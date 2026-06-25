import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePronunciationAttempt } from '@/composables/usePronunciationAttempt'
import { apiPronounce } from '@/services/api'
import { judgeSynonyms, pronunciationTip } from '@/services/llm'
import { useSettingsStore } from '@/stores/settings'
import type { PronounceResponse } from '@/types'

vi.mock('@/services/api')
vi.mock('@/services/llm', () => ({
  judgeSynonyms: vi.fn().mockResolvedValue([]),
  pronunciationTip: vi.fn().mockResolvedValue(''),
}))

const mockPronounce = vi.mocked(apiPronounce)
const mockJudge = vi.mocked(judgeSynonyms)
const mockTip = vi.mocked(pronunciationTip)

function response(text: string, words: PronounceResponse['words']): PronounceResponse {
  return { text, words, segments: [] }
}

// A clean, fully-recognized single-word read.
const cleanResponse = response('gehen', [{ word: 'gehen', start: 0, end: 0.3, probability: 0.95 }])

describe('usePronunciationAttempt', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockPronounce.mockReset()
    mockJudge.mockReset().mockResolvedValue([])
    mockTip.mockReset().mockResolvedValue('')
  })

  it('scores a recording into result with itemId and timestamp (T002 happy path)', async () => {
    mockPronounce.mockResolvedValue(cleanResponse)
    const a = usePronunciationAttempt()
    expect(a.processing.value).toBe(false)
    await a.score('gehen', new Blob(['x']), 'card-1')
    expect(mockPronounce).toHaveBeenCalledOnce()
    expect(a.processing.value).toBe(false)
    expect(a.result.value).not.toBeNull()
    expect(a.result.value!.itemId).toBe('card-1')
    expect(a.result.value!.target).toBe('gehen')
    expect(typeof a.result.value!.attemptedAt).toBe('string')
    expect(a.errorMsg.value).toBe('')
  })

  it('sets errorMsg and leaves result null when scoring fails (T002 error path)', async () => {
    mockPronounce.mockRejectedValue(new Error('boom'))
    const a = usePronunciationAttempt()
    await a.score('gehen', new Blob(['x']), 'card-1')
    expect(a.result.value).toBeNull()
    expect(a.errorMsg.value).not.toBe('')
    expect(a.processing.value).toBe(false)
  })

  it('reset() clears result, tip and errorMsg (T002 reset)', async () => {
    mockPronounce.mockResolvedValue(cleanResponse)
    const a = usePronunciationAttempt()
    await a.score('gehen', new Blob(['x']), 'card-1')
    a.reset()
    expect(a.result.value).toBeNull()
    expect(a.tip.value).toBe('')
    expect(a.errorMsg.value).toBe('')
  })

  it('upgrades an accepted substitution to a variant and rescoring improves overall (T012 synonyms)', async () => {
    // Target "Besprechung", learner said "Meeting" — a valid synonym.
    mockPronounce.mockResolvedValue(
      response('Meeting', [{ word: 'Meeting', start: 0, end: 0.4, probability: 0.9 }]),
    )
    mockJudge.mockResolvedValue([true])
    const a = usePronunciationAttempt()
    await a.score('Besprechung', new Blob(['x']), 'card-1')
    expect(mockJudge).toHaveBeenCalledOnce()
    const word = a.result.value!.perWord[0]
    expect(word.status).toBe('variant')
    expect(a.result.value!.overall).toBeGreaterThan(0)
  })

  it('falls back without upgrades when the synonym judge times out (T012 fallback)', async () => {
    vi.useFakeTimers()
    mockPronounce.mockResolvedValue(
      response('Meeting', [{ word: 'Meeting', start: 0, end: 0.4, probability: 0.9 }]),
    )
    // Judge never resolves → the 8s time-box must win.
    mockJudge.mockReturnValue(new Promise<boolean[]>(() => {}))
    const a = usePronunciationAttempt()
    const p = a.score('Besprechung', new Blob(['x']), 'card-1')
    await vi.advanceTimersByTimeAsync(8000)
    await p
    expect(a.result.value).not.toBeNull()
    expect(a.result.value!.perWord[0].status).toBe('wrong')
    vi.useRealTimers()
  })

  it('fetches a tip only when enabled and there are trouble words (T015 tip gating)', async () => {
    // A missed word produces trouble words.
    mockPronounce.mockResolvedValue(response('', []))
    mockTip.mockResolvedValue('Practice the German ü sound.')
    const a = usePronunciationAttempt()
    await a.score('gehen', new Blob(['x']), 'card-1')
    expect(mockTip).toHaveBeenCalledOnce()
    expect(a.tip.value).toBe('Practice the German ü sound.')
  })

  it('does not fetch a tip when tips are disabled (T015 tip gating)', async () => {
    mockPronounce.mockResolvedValue(response('', []))
    const settings = useSettingsStore()
    settings.pronunciationTipsEnabled = false
    const a = usePronunciationAttempt()
    await a.score('gehen', new Blob(['x']), 'card-1')
    expect(mockTip).not.toHaveBeenCalled()
    expect(a.tip.value).toBe('')
  })

  it('does not fetch a tip on a clean read with no trouble words (T015 tip gating)', async () => {
    mockPronounce.mockResolvedValue(cleanResponse)
    const a = usePronunciationAttempt()
    await a.score('gehen', new Blob(['x']), 'card-1')
    expect(mockTip).not.toHaveBeenCalled()
  })
})
