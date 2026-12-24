import type { Flashcard } from '@/types'
import { mapSetSerializer } from '@/stores/persistSerializer'

/** Pinia ids of the stores that move between devices. */
export const STATE_KEYS = ['flashcard', 'chat', 'phrases', 'settings'] as const
export type StateKey = (typeof STATE_KEYS)[number]

/** Prefix of the copies that stateSync makes before a restored server replaces newer data. */
export const BEFORE_RESTORE = 'before-restore:'

export interface Backup {
  app: 'german-b1'
  format: 1
  exportedAt: string
  origin: string
  states: Partial<Record<StateKey, string>>
}

export interface FlashcardSummary {
  cards: number
  reviewed: number
  lastReview: Date | null
}

/** Reads the browser data. With a prefix, a copy under that prefix goes before the current data. */
export function buildBackup(prefix = ''): Backup {
  const states: Backup['states'] = {}
  for (const key of STATE_KEYS) {
    const raw = localStorage.getItem(prefix + key) ?? localStorage.getItem(key)
    if (raw !== null) states[key] = raw
  }
  return {
    app: 'german-b1',
    format: 1,
    exportedAt: new Date().toISOString(),
    origin: window.location.origin,
    states,
  }
}

/** Reads a backup file. Throws an error with a message for the user if the file is not a valid backup. */
export function parseBackup(text: string): Backup {
  let file: Partial<Backup>
  try {
    file = JSON.parse(text) as Partial<Backup>
  } catch {
    throw new Error('The file is not a JSON file.')
  }
  if (file?.app !== 'german-b1') throw new Error('The file is not a German B1 backup.')
  if (file.format !== 1) throw new Error(`The backup format ${file.format} is not supported.`)
  const states = file.states ?? {}
  if (typeof states.flashcard !== 'string') throw new Error('The backup has no flashcard data.')
  for (const key of STATE_KEYS) {
    const raw = states[key]
    if (raw === undefined) continue
    try {
      if (typeof raw !== 'string') throw new Error()
      mapSetSerializer.deserialize(raw)
    } catch {
      throw new Error(`The ${key} data in the backup is damaged.`)
    }
  }
  return file as Backup
}

export function summarizeFlashcards(raw: string): FlashcardSummary {
  const state = mapSetSerializer.deserialize(raw) as {
    cards?: Map<string, Flashcard> | Record<string, Flashcard>
  }
  const cards =
    state.cards instanceof Map ? [...state.cards.values()] : Object.values(state.cards ?? {})

  // A failed review resets `repetition` to 0, but its interval is at least 1.
  const reviewed = cards.filter((card) => card.interval > 0)
  const times = reviewed.map(reviewTime)
  return {
    cards: cards.length,
    reviewed: reviewed.length,
    lastReview: times.length > 0 ? new Date(Math.max(...times)) : null,
  }
}

function reviewTime(card: Flashcard): number {
  const date = new Date(card.dueDate)
  date.setDate(date.getDate() - card.interval)
  return date.getTime()
}
