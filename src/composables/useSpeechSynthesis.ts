import { ref } from 'vue'

/**
 * Plays a spoken model of German text via the browser SpeechSynthesis API.
 * `supported` is false (and `speak` is a no-op) when no German voice is available,
 * so callers can hide the "listen" control as a progressive enhancement.
 */
export function useSpeechSynthesis() {
  const supported = ref(false)
  let germanVoice: SpeechSynthesisVoice | null = null

  function getSynth(): SpeechSynthesis | null {
    return typeof window !== 'undefined' ? window.speechSynthesis ?? null : null
  }

  function refreshVoices() {
    const synth = getSynth()
    if (!synth) {
      supported.value = false
      return
    }
    const voices = synth.getVoices?.() ?? []
    germanVoice = voices.find((v) => v.lang?.toLowerCase().startsWith('de')) ?? null
    supported.value = germanVoice !== null
  }

  function speak(text: string, opts: { rate?: number } = {}) {
    const synth = getSynth()
    if (!synth || !germanVoice) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = germanVoice
    utterance.lang = germanVoice.lang
    utterance.rate = opts.rate ?? 0.9
    synth.speak(utterance)
  }

  refreshVoices()
  const synth = getSynth()
  if (synth && 'onvoiceschanged' in synth) {
    synth.onvoiceschanged = refreshVoices
  }

  return { supported, speak, refreshVoices }
}
