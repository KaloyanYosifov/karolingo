import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useSpeechSynthesis } from '@/composables/useSpeechSynthesis'

class FakeUtterance {
  voice: unknown = null
  lang = ''
  rate = 1
  constructor(public text: string) {}
}

function stubSynth(voices: { lang: string }[]) {
  const speak = vi.fn<(...args: any[]) => any>()
  const cancel = vi.fn<(...args: any[]) => any>()
  vi.stubGlobal('window', {
    speechSynthesis: { getVoices: () => voices, speak, cancel, onvoiceschanged: null },
  })
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance as unknown as typeof SpeechSynthesisUtterance)
  return { speak, cancel }
}

describe('useSpeechSynthesis', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is supported and speaks when a German voice exists', () => {
    const { speak } = stubSynth([{ lang: 'en-US' }, { lang: 'de-DE' }])
    const synth = useSpeechSynthesis()
    expect(synth.supported.value).toBe(true)
    synth.speak('Hallo', { rate: 0.8 })
    expect(speak).toHaveBeenCalledOnce()
    const utterance = speak.mock.calls[0][0] as FakeUtterance
    expect(utterance.text).toBe('Hallo')
    expect(utterance.rate).toBe(0.8)
    expect((utterance.voice as { lang: string }).lang).toBe('de-DE')
  })

  it('is unsupported and is a no-op without a German voice', () => {
    const { speak } = stubSynth([{ lang: 'en-US' }])
    const synth = useSpeechSynthesis()
    expect(synth.supported.value).toBe(false)
    synth.speak('Hallo')
    expect(speak).not.toHaveBeenCalled()
  })
})
