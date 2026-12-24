import { describe, it, expect, beforeEach } from 'vitest'
import { buildBackup, parseBackup, summarizeFlashcards } from '@/services/backup'
import { mapSetSerializer } from '@/stores/persistSerializer'

const newCard = { id: 'a', interval: 0, repetition: 0, dueDate: '2026-12-01T10:00:00.000Z' }
const reviewedCard = { id: 'b', interval: 6, repetition: 2, dueDate: '2026-12-20T10:00:00.000Z' }
const failedCard = { id: 'c', interval: 1, repetition: 0, dueDate: '2026-12-19T10:00:00.000Z' }

function serializeCards(cards: { id: string }[]): string {
  return mapSetSerializer.serialize({
    decks: new Map(),
    cards: new Map(cards.map((c) => [c.id, c])),
    seededVersion: 2,
  })
}

describe('buildBackup', () => {
  beforeEach(() => localStorage.clear())

  it('contains the raw stored string of each synced store', () => {
    localStorage.setItem('flashcard', '{"cards":{}}')
    localStorage.setItem('chat', '{"agents":{}}')
    localStorage.setItem('phrases', '{"bookmarks":[]}')
    localStorage.setItem('settings', '{"reviewRatio":0.3}')
    localStorage.setItem('speaking', '{"ignored":true}')

    const backup = buildBackup()

    expect(backup.app).toBe('german-b1')
    expect(backup.format).toBe(1)
    expect(new Date(backup.exportedAt).toISOString()).toBe(backup.exportedAt)
    expect(backup.origin).toBe(window.location.origin)
    expect(backup.states).toEqual({
      flashcard: '{"cards":{}}',
      chat: '{"agents":{}}',
      phrases: '{"bookmarks":[]}',
      settings: '{"reviewRatio":0.3}',
    })
  })

  it('leaves out a store that has no stored data', () => {
    localStorage.setItem('settings', '{}')
    expect(Object.keys(buildBackup().states)).toEqual(['settings'])
  })
})

describe('summarizeFlashcards', () => {
  it('counts passed and failed reviews and finds the newest one', () => {
    const summary = summarizeFlashcards(serializeCards([newCard, reviewedCard, failedCard]))
    expect(summary.cards).toBe(3)
    expect(summary.reviewed).toBe(2)
    expect(summary.lastReview?.toISOString()).toBe('2026-12-18T10:00:00.000Z')
  })

  it('has no last review when no card has a review', () => {
    const summary = summarizeFlashcards(serializeCards([newCard]))
    expect(summary).toEqual({ cards: 1, reviewed: 0, lastReview: null })
  })

  it('reads the old format with a plain object of cards', () => {
    const summary = summarizeFlashcards(JSON.stringify({ cards: { a: newCard, b: reviewedCard } }))
    expect(summary.cards).toBe(2)
    expect(summary.reviewed).toBe(1)
  })
})

describe('parseBackup', () => {
  function backupText(overrides: Record<string, unknown> = {}) {
    return JSON.stringify({
      app: 'german-b1',
      format: 1,
      exportedAt: '2026-12-24T10:00:00.000Z',
      origin: 'http://localhost:5173',
      states: { flashcard: serializeCards([newCard]), settings: '{"reviewRatio":0.3}' },
      ...overrides,
    })
  }

  it('accepts the output of buildBackup', () => {
    localStorage.clear()
    localStorage.setItem('flashcard', serializeCards([newCard, reviewedCard]))
    localStorage.setItem('chat', '{"activeAgentId":"herr-streng"}')
    const backup = buildBackup()

    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
  })

  it('rejects a file that is not JSON', () => {
    expect(() => parseBackup('not json')).toThrow('The file is not a JSON file.')
  })

  it('rejects a file from another app', () => {
    expect(() => parseBackup(backupText({ app: 'other' }))).toThrow(
      'The file is not a German B1 backup.',
    )
  })

  it('rejects an unknown format', () => {
    expect(() => parseBackup(backupText({ format: 2 }))).toThrow(
      'The backup format 2 is not supported.',
    )
  })

  it('rejects a backup without flashcard data', () => {
    expect(() => parseBackup(backupText({ states: { settings: '{}' } }))).toThrow(
      'The backup has no flashcard data.',
    )
  })

  it('rejects a state string that does not parse', () => {
    expect(() =>
      parseBackup(backupText({ states: { flashcard: serializeCards([]), chat: '{broken' } })),
    ).toThrow('The chat data in the backup is damaged.')
  })
})
