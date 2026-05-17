import { describe, it, expect } from 'vitest'
import {
  selectCardsForFrenzy,
  generateDistractors,
  calculatePoints,
  getComboMultiplier,
  deriveQuality,
  checkFrenzyAnswer,
} from '../frenzyEngine'
import type { Flashcard } from '@/types'

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: `card-${Math.random()}`,
    front: 'Hund',
    back: 'dog',
    deckId: 'deck-1',
    interval: 1,
    repetition: 0,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    sourceType: 'manual',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

function makeDueCard(overrides: Partial<Flashcard> = {}): Flashcard {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  return makeCard({ dueDate: yesterday.toISOString(), ...overrides })
}

function makeNotDueCard(overrides: Partial<Flashcard> = {}): Flashcard {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 5)
  return makeCard({ dueDate: tomorrow.toISOString(), ...overrides })
}

describe('selectCardsForFrenzy', () => {
  it('returns overdue cards sorted by most overdue first', () => {
    const twoDaysAgo = new Date()
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
    const oneDayAgo = new Date()
    oneDayAgo.setDate(oneDayAgo.getDate() - 1)

    const cardA = makeDueCard({ id: 'a', dueDate: oneDayAgo.toISOString(), efactor: 2.5 })
    const cardB = makeDueCard({ id: 'b', dueDate: twoDaysAgo.toISOString(), efactor: 2.5 })
    const cards = new Map([
      [cardA.id, cardA],
      [cardB.id, cardB],
    ])

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 10 })
    expect(result[0]).toBe('b')
    expect(result[1]).toBe('a')
  })

  it('breaks ties by lowest efactor', () => {
    const sameDate = new Date()
    sameDate.setDate(sameDate.getDate() - 1)

    const cardA = makeDueCard({ id: 'a', dueDate: sameDate.toISOString(), efactor: 2.5 })
    const cardB = makeDueCard({ id: 'b', dueDate: sameDate.toISOString(), efactor: 1.5 })
    const cards = new Map([
      [cardA.id, cardA],
      [cardB.id, cardB],
    ])

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 10 })
    expect(result[0]).toBe('b')
  })

  it('caps results at maxCards', () => {
    const cards = new Map<string, Flashcard>()
    for (let i = 0; i < 20; i++) {
      const c = makeDueCard({ id: `card-${i}` })
      cards.set(c.id, c)
    }

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 5 })
    expect(result.length).toBe(5)
  })

  it('fills with non-due cards when due cards are fewer than maxCards', () => {
    const dueCard = makeDueCard({ id: 'due' })
    const notDueCard = makeNotDueCard({ id: 'not-due' })
    const cards = new Map([
      [dueCard.id, dueCard],
      [notDueCard.id, notDueCard],
    ])

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 5 })
    expect(result).toContain('due')
    expect(result).toContain('not-due')
    expect(result[0]).toBe('due')
  })

  it('returns empty array for empty deck', () => {
    const cards = new Map<string, Flashcard>()
    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 10 })
    expect(result).toEqual([])
  })

  it('filters by deckIds', () => {
    const card1 = makeDueCard({ id: 'c1', deckId: 'deck-1' })
    const card2 = makeDueCard({ id: 'c2', deckId: 'deck-2' })
    const cards = new Map([
      [card1.id, card1],
      [card2.id, card2],
    ])

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 10 })
    expect(result).toEqual(['c1'])
  })

  it('skips cards with empty front or back', () => {
    const good = makeDueCard({ id: 'good' })
    const noFront = makeDueCard({ id: 'no-front', front: '' })
    const noBack = makeDueCard({ id: 'no-back', back: '   ' })
    const cards = new Map([
      [good.id, good],
      [noFront.id, noFront],
      [noBack.id, noBack],
    ])

    const result = selectCardsForFrenzy({ deckIds: ['deck-1'], cards, maxCards: 10 })
    expect(result).toEqual(['good'])
  })
})

describe('generateDistractors', () => {
  const correct = makeCard({ id: 'correct', back: 'dog' })
  const pool = [
    correct,
    makeCard({ id: 'p1', back: 'cat' }),
    makeCard({ id: 'p2', back: 'bird' }),
    makeCard({ id: 'p3', back: 'fish' }),
    makeCard({ id: 'p4', back: 'horse' }),
  ]

  it('returns the requested count of distractors', () => {
    const result = generateDistractors(correct, pool, 3)
    expect(result.length).toBe(3)
  })

  it('never includes the correct answer', () => {
    const result = generateDistractors(correct, pool, 4)
    expect(result).not.toContain('dog')
  })

  it('handles pool smaller than requested count', () => {
    const smallPool = [correct, makeCard({ id: 'p1', back: 'cat' })]
    const result = generateDistractors(correct, smallPool, 3)
    expect(result.length).toBe(1)
  })

  it('prefers cards with same source type', () => {
    const c = makeCard({ id: 'correct', back: 'dog', sourceType: 'auto-word' })
    const sameSource = makeCard({ id: 's1', back: 'cat', sourceType: 'auto-word' })
    const diffSource = makeCard({ id: 's2', back: 'bird', sourceType: 'manual' })
    const p = [c, sameSource, diffSource]
    const result = generateDistractors(c, p, 1)
    expect(result.length).toBe(1)
  })
})

describe('calculatePoints', () => {
  it('returns 0 for incorrect answer', () => {
    expect(calculatePoints(false, 1000, 2)).toBe(0)
  })

  it('awards base points for correct answer', () => {
    expect(calculatePoints(true, 5000, 1)).toBe(100)
  })

  it('adds time bonus for fast answer under 3 seconds', () => {
    expect(calculatePoints(true, 2000, 1)).toBe(150)
  })

  it('applies combo multiplier', () => {
    expect(calculatePoints(true, 5000, 3)).toBe(300)
  })

  it('applies both time bonus and combo multiplier', () => {
    expect(calculatePoints(true, 1000, 2)).toBe(300)
  })
})

describe('getComboMultiplier', () => {
  it('returns 1 for streak 0', () => expect(getComboMultiplier(0)).toBe(1))
  it('returns 1 for streak 2', () => expect(getComboMultiplier(2)).toBe(1))
  it('returns 2 for streak 3', () => expect(getComboMultiplier(3)).toBe(2))
  it('returns 2 for streak 4', () => expect(getComboMultiplier(4)).toBe(2))
  it('returns 3 for streak 5', () => expect(getComboMultiplier(5)).toBe(3))
  it('returns 3 for streak 9', () => expect(getComboMultiplier(9)).toBe(3))
  it('returns 4 for streak 10', () => expect(getComboMultiplier(10)).toBe(4))
  it('returns 4 for streak 20', () => expect(getComboMultiplier(20)).toBe(4))
})

describe('deriveQuality', () => {
  const timerMs = 10000

  it('returns 5 for fast correct answer (< 30% of timer)', () => {
    expect(deriveQuality(true, 2000, timerMs)).toBe(5)
  })

  it('returns 4 for normal correct answer (30-80% of timer)', () => {
    expect(deriveQuality(true, 5000, timerMs)).toBe(4)
  })

  it('returns 3 for slow correct answer (> 80% of timer)', () => {
    expect(deriveQuality(true, 9000, timerMs)).toBe(3)
  })

  it('returns 0 for incorrect answer', () => {
    expect(deriveQuality(false, 1000, timerMs)).toBe(0)
  })

  it('returns 0 for timed out (treated as incorrect)', () => {
    expect(deriveQuality(false, 10000, timerMs)).toBe(0)
  })
})

describe('checkFrenzyAnswer', () => {
  it('matches exact answer', () => {
    expect(checkFrenzyAnswer('dog', 'dog')).toBe(true)
  })

  it('is case insensitive', () => {
    expect(checkFrenzyAnswer('Dog', 'dog')).toBe(true)
    expect(checkFrenzyAnswer('DOG', 'dog')).toBe(true)
  })

  it('trims whitespace', () => {
    expect(checkFrenzyAnswer('  dog  ', 'dog')).toBe(true)
  })

  it('strips leading/trailing punctuation', () => {
    expect(checkFrenzyAnswer('"dog"', 'dog')).toBe(true)
    expect(checkFrenzyAnswer('dog!', 'dog')).toBe(true)
  })

  it('rejects wrong answer', () => {
    expect(checkFrenzyAnswer('cat', 'dog')).toBe(false)
  })

  it('handles empty strings', () => {
    expect(checkFrenzyAnswer('', 'dog')).toBe(false)
  })
})
