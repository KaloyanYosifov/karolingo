import type { Flashcard, CardSelectionOptions } from '@/types'
import { isDue } from '@/services/spacedRepetition'

export function selectCardsForFrenzy(options: CardSelectionOptions): string[] {
  const { deckIds, cards, maxCards } = options
  const deckSet = new Set(deckIds)
  const due: Flashcard[] = []
  const notDue: Flashcard[] = []

  for (const card of cards.values()) {
    if (!deckSet.has(card.deckId)) continue
    if (!card.front.trim() || !card.back.trim()) continue
    if (isDue(card)) {
      due.push(card)
    } else {
      notDue.push(card)
    }
  }

  const now = Date.now()
  due.sort((a, b) => {
    const aOverdue = now - new Date(a.dueDate).getTime()
    const bOverdue = now - new Date(b.dueDate).getTime()
    if (bOverdue !== aOverdue) return bOverdue - aOverdue
    return a.efactor - b.efactor
  })

  notDue.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())

  const selected = [...due, ...notDue]
  return selected.slice(0, maxCards).map((c) => c.id)
}

export function generateDistractors(correctCard: Flashcard, pool: Flashcard[], count: number, answerField: 'front' | 'back' = 'back'): string[] {
  const correctValue = correctCard[answerField].trim()
  const candidates = pool.filter(
    (c) => c.id !== correctCard.id && c[answerField].trim() !== correctValue,
  )

  const correctLen = correctValue.length
  candidates.sort((a, b) => {
    const sameSourceA = a.sourceType === correctCard.sourceType ? 0 : 1
    const sameSourceB = b.sourceType === correctCard.sourceType ? 0 : 1
    if (sameSourceA !== sameSourceB) return sameSourceA - sameSourceB
    return Math.abs(a[answerField].length - correctLen) - Math.abs(b[answerField].length - correctLen)
  })

  const picked = candidates.slice(0, Math.max(count * 2, 6))
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = picked[i]!
    picked[i] = picked[j]!
    picked[j] = tmp
  }

  return picked.slice(0, count).map((c) => c[answerField])
}

export function calculatePoints(
  isCorrect: boolean,
  responseTimeMs: number,
  comboMultiplier: number,
): number {
  if (!isCorrect) return 0
  const basePoints = 100
  const timeBonus = responseTimeMs < 3000 ? 50 : 0
  return (basePoints + timeBonus) * comboMultiplier
}

export function getComboMultiplier(streak: number): number {
  if (streak >= 10) return 4
  if (streak >= 5) return 3
  if (streak >= 3) return 2
  return 1
}

export function deriveQuality(
  isCorrect: boolean,
  responseTimeMs: number,
  timerDurationMs: number,
): number {
  if (!isCorrect) return 0
  const ratio = responseTimeMs / timerDurationMs
  if (ratio < 0.3) return 5
  if (ratio <= 0.8) return 4
  return 3
}

export function checkFrenzyAnswer(userAnswer: string, correctAnswer: string): boolean {
  const normalize = (s: string) =>
    s.trim().toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
  return normalize(userAnswer) === normalize(correctAnswer)
}
