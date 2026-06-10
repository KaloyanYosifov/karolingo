import type { Flashcard } from '@/types'

export function sm2(card: Flashcard, quality: number): Flashcard {
  let { interval, repetition, efactor } = card

  if (quality >= 3) {
    if (repetition === 0) interval = 1
    else if (repetition === 1) interval = 6
    else interval = Math.round(interval * efactor)
    repetition++
  } else {
    repetition = 0
    interval = 1
  }

  efactor = Math.max(
    1.3,
    efactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  )

  const dueDate = new Date()
  dueDate.setDate(dueDate.getDate() + interval)

  return { ...card, interval, repetition, efactor, dueDate: dueDate.toISOString() }
}

export function dueCutoffMs(): number {
  const today = new Date()
  today.setHours(23, 59, 59, 999)
  return today.getTime()
}

export function isDue(card: Flashcard): boolean {
  return new Date(card.dueDate).getTime() <= dueCutoffMs()
}
