import { ref } from 'vue'
import { apiPronounce } from '@/services/api'
import { scoreAttempt, applySynonyms } from '@/services/pronunciation'
import { pronunciationTip, judgeSynonyms } from '@/services/llm'
import { useSettingsStore } from '@/stores/settings'
import type { PronunciationResult } from '@/types'

/**
 * Drives one spoken attempt: transcribe → score → accept synonyms → coaching tip.
 * Extracted from SpeakingView so the speaking trainer and the flashcard speak mode
 * share a single implementation. The caller owns what to do with `result` (e.g.
 * record it / advance the SR schedule); this composable only produces the scoring.
 */
export function usePronunciationAttempt() {
  const settings = useSettingsStore()

  const processing = ref(false)
  const errorMsg = ref('')
  const result = ref<PronunciationResult | null>(null)
  const tip = ref('')

  async function score(target: string, blob: Blob, itemId = ''): Promise<void> {
    processing.value = true
    errorMsg.value = ''
    try {
      const response = await apiPronounce(blob, 'de')
      let scored: PronunciationResult = {
        ...scoreAttempt(target, response),
        itemId,
        attemptedAt: new Date().toISOString(),
      }
      scored = await acceptSynonyms(scored)
      result.value = scored
      void maybeFetchTip(result.value)
    } catch {
      errorMsg.value = 'Could not score that recording. Please try again.'
    } finally {
      processing.value = false
    }
  }

  // When some words didn't match, ask the LLM whether they're acceptable synonyms/
  // variants and upgrade the accepted ones. A clean read has no mismatches, so this
  // never runs then. Time-boxed so a slow/offline model can't stall the feedback.
  async function acceptSynonyms(scored: PronunciationResult): Promise<PronunciationResult> {
    const subs = scored.perWord
      .map((w, i) => ({ i, w }))
      .filter((x) => x.w.status === 'wrong' && x.w.spoken)
    if (subs.length === 0) return scored
    const pairs = subs.map((x) => ({ target: x.w.target, spoken: x.w.spoken as string }))
    const verdicts = await withTimeout(judgeSynonyms(scored.target, scored.transcript, pairs), 8000, [])
    const accepted = new Set<number>()
    subs.forEach((x, k) => {
      if (verdicts[k]) accepted.add(x.i)
    })
    return accepted.size ? applySynonyms(scored, accepted) : scored
  }

  // Fetch the coaching tip in the background so feedback shows immediately.
  async function maybeFetchTip(r: PronunciationResult): Promise<void> {
    if (!settings.pronunciationTipsEnabled || r.troubleWords.length === 0) return
    try {
      const text = await pronunciationTip(r.target, r.transcript, r.troubleWords)
      // Ignore if the learner already moved on.
      if (result.value === r) tip.value = text
    } catch {
      // tip is optional — silently skip on failure
    }
  }

  function reset(): void {
    result.value = null
    tip.value = ''
    errorMsg.value = ''
  }

  return { processing, errorMsg, result, tip, score, reset }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))])
}
