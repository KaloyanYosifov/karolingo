import { describe, it, expect } from 'vitest'
import { sm2, isDue } from '@/services/spacedRepetition'
import type { Flashcard } from '@/types'

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'c-001',
    front: 'gehen',
    back: 'to go',
    deckId: 'd-001',
    interval: 0,
    repetition: 0,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    sourceType: 'manual',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

describe('SM-2 algorithm', () => {
  it('quality >= 3 increases interval on first correct (interval becomes 1)', () => {
    const card = makeCard({ repetition: 0, interval: 0 })
    const result = sm2(card, 4)
    expect(result.interval).toBe(1)
    expect(result.repetition).toBe(1)
  })

  it('second correct gives interval 6', () => {
    const card = makeCard({ repetition: 1, interval: 1 })
    const result = sm2(card, 4)
    expect(result.interval).toBe(6)
    expect(result.repetition).toBe(2)
  })

  it('quality < 3 resets to interval 1 and repetition 0', () => {
    const card = makeCard({ repetition: 3, interval: 15 })
    const result = sm2(card, 2)
    expect(result.interval).toBe(1)
    expect(result.repetition).toBe(0)
  })

  it('efactor never drops below 1.3', () => {
    let card = makeCard({ efactor: 1.4 })
    for (let i = 0; i < 10; i++) {
      card = sm2(card, 0)
    }
    expect(card.efactor).toBeGreaterThanOrEqual(1.3)
  })

  it('efactor increases on quality 5 (perfect response)', () => {
    const card = makeCard({ efactor: 2.5 })
    const result = sm2(card, 5)
    expect(result.efactor).toBeGreaterThan(2.5)
  })

  it('dueDate is set interval days in the future', () => {
    const card = makeCard({ repetition: 0, interval: 0 })
    const result = sm2(card, 4)
    const dueDate = new Date(result.dueDate)
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    expect(dueDate.toDateString()).toBe(tomorrow.toDateString())
  })
})

describe('SM-2 on a generalized SR record', () => {
  it('operates on a minimal record and preserves extra fields', () => {
    const record = {
      itemId: 's-1',
      interval: 1,
      repetition: 1,
      efactor: 2.5,
      dueDate: new Date().toISOString(),
      lastScore: 40,
    }
    const result = sm2(record, 4)
    expect(result.interval).toBe(6)
    expect(result.repetition).toBe(2)
    // non-SR fields survive the update
    expect(result.itemId).toBe('s-1')
    expect(result.lastScore).toBe(40)
  })
})

describe('isDue', () => {
  it('returns true for card with dueDate in the past', () => {
    const card = makeCard({ dueDate: new Date(Date.now() - 86400000).toISOString() })
    expect(isDue(card)).toBe(true)
  })

  it('returns true for card with dueDate today', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const card = makeCard({ dueDate: today.toISOString() })
    expect(isDue(card)).toBe(true)
  })

  it('returns false for card with dueDate in the future', () => {
    const future = new Date(Date.now() + 86400000 * 2)
    const card = makeCard({ dueDate: future.toISOString() })
    expect(isDue(card)).toBe(false)
  })
})
