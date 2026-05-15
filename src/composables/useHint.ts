import { ref, computed } from 'vue'
import type { Word } from '@/types'

export function useHint(correctWords: string[], maxHints = 3) {
  const hintsUsed = ref(0)
  const canHint = computed(() => hintsUsed.value < maxHints)

  function getNextHint(userWords: string[]): string | null {
    if (!canHint.value) return null

    for (let i = 0; i < correctWords.length; i++) {
      if (userWords[i] !== correctWords[i]) {
        hintsUsed.value++
        if (i === 0) {
          return `Start with: "${correctWords[0]}"`
        }
        return `Position ${i + 1} should be: "${correctWords[i]}"`
      }
    }

    if (userWords.length < correctWords.length) {
      hintsUsed.value++
      return `Add the word: "${correctWords[userWords.length]}"`
    }

    return null
  }

  function reset() {
    hintsUsed.value = 0
  }

  return { hintsUsed, canHint, getNextHint, reset }
}
