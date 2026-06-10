import { describe, it, expect } from 'vitest'
import { useHint } from '@/composables/useHint'

const correct = ['Ich', 'gehe', 'ins', 'Kino']

describe('useHint', () => {
  it('starts with no hints used and can hint', () => {
    const { hintsUsed, canHint } = useHint(correct)
    expect(hintsUsed.value).toBe(0)
    expect(canHint.value).toBe(true)
  })

  it('hints the first word when nothing is placed', () => {
    const { getNextHint, hintsUsed } = useHint(correct)
    expect(getNextHint([])).toBe('Start with: "Ich"')
    expect(hintsUsed.value).toBe(1)
  })

  it('hints the first mismatched mid-sentence position', () => {
    const { getNextHint } = useHint(correct)
    const hint = getNextHint(['Ich', 'gehe', 'zum'])
    expect(hint).toBe('Position 3 should be: "ins"')
  })

  it('treats a missing trailing word as a position mismatch', () => {
    // The loop reaches the first index where userWords is undefined, so an
    // incomplete-but-correct prefix surfaces as a position hint, not an "add" hint.
    const { getNextHint } = useHint(correct)
    const hint = getNextHint(['Ich', 'gehe'])
    expect(hint).toBe('Position 3 should be: "ins"')
  })

  it('returns null when the answer already matches', () => {
    const { getNextHint } = useHint(correct)
    expect(getNextHint(['Ich', 'gehe', 'ins', 'Kino'])).toBeNull()
  })

  it('stops hinting once the max is reached', () => {
    const { getNextHint, canHint, hintsUsed } = useHint(correct, 1)
    expect(getNextHint([])).toBe('Start with: "Ich"')
    expect(canHint.value).toBe(false)
    expect(getNextHint([])).toBeNull()
    expect(hintsUsed.value).toBe(1)
  })

  it('reset restores the hint counter', () => {
    const { getNextHint, reset, hintsUsed, canHint } = useHint(correct, 1)
    getNextHint([])
    expect(canHint.value).toBe(false)
    reset()
    expect(hintsUsed.value).toBe(0)
    expect(canHint.value).toBe(true)
  })
})
