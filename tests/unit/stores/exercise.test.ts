import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useExerciseStore } from '@/stores/exercise'
import type { Sentence, Word } from '@/types'

const mockWords: Word[] = [
  {
    id: 'w-001',
    german: 'gehen',
    english: 'to go',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe ins Kino.',
    exampleTranslation: 'I go to the cinema.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
]

const mockSentences: Sentence[] = [
  {
    id: 's-001',
    english: 'I go to the cinema.',
    german: 'Ich gehe ins Kino.',
    words: ['w-001'],
    distractors: [],
    category: 'daily-life',
    difficulty: 2,
    source: 'seed',
  },
  {
    id: 's-002',
    english: 'I buy a book.',
    german: 'Ich kaufe ein Buch.',
    words: ['w-001'],
    distractors: [],
    category: 'shopping',
    difficulty: 2,
    source: 'seed',
  },
]

describe('exerciseStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('startSession populates currentSession with exercises', () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)
    expect(store.currentSession.length).toBeGreaterThan(0)
  })

  it('submitAnswer updates exerciseProgress', () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)
    const exercise = store.currentSession[0]
    store.submitAnswer(exercise.id, 'some answer', true)
    const progress = store.exerciseProgress.get(exercise.id)
    expect(progress).toBeDefined()
    expect(progress!.attempts).toBe(1)
    expect(progress!.correctCount).toBe(1)
  })

  it('submitAnswer tracks incorrect answers', () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)
    const exercise = store.currentSession[0]
    store.submitAnswer(exercise.id, 'wrong answer', false)
    const progress = store.exerciseProgress.get(exercise.id)
    expect(progress!.correctCount).toBe(0)
    expect(progress!.needsReview).toBe(false) // only 1 attempt so far
  })

  it('completeSession computes summary', () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)
    const exercise = store.currentSession[0]
    store.submitAnswer(exercise.id, 'Ich gehe ins Kino.', true)
    const summary = store.completeSession()
    expect(summary).toBeDefined()
    expect(summary!.total).toBeGreaterThan(0)
  })

  it('getReviewItems returns items with needsReview=true', () => {
    const store = useExerciseStore()
    store.exerciseProgress.set('s-001', {
      exerciseId: 's-001',
      exerciseType: 'sentence-build',
      attempts: 5,
      correctCount: 2,
      lastAttempted: new Date().toISOString(),
      needsReview: true,
    })
    const reviewItems = store.getReviewItems()
    expect(reviewItems.some((r) => r.exerciseId === 's-001')).toBe(true)
  })
})
