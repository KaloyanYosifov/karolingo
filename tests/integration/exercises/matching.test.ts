import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useExerciseStore } from '@/stores/exercise'
import { generateMatchExercise } from '@/services/exerciseEngine'
import type { Word } from '@/types'

const mockWords: Word[] = [
  {
    id: 'w-001', german: 'gehen', english: 'to go', partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe.', exampleTranslation: 'I go.',
    category: 'daily-life', level: 'B1', source: 'seed',
  },
  {
    id: 'w-002', german: 'kaufen', english: 'to buy', partOfSpeech: 'verb',
    exampleSentence: 'Ich kaufe.', exampleTranslation: 'I buy.',
    category: 'shopping', level: 'B1', source: 'seed',
  },
  {
    id: 'w-003', german: 'das Buch', english: 'book', partOfSpeech: 'noun', gender: 'das',
    exampleSentence: 'Das Buch ist gut.', exampleTranslation: 'The book is good.',
    category: 'daily-life', level: 'B1', source: 'seed',
  },
]

describe('Matching Exercise Flow (Integration)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('generateMatchExercise returns German and English columns', () => {
    const result = generateMatchExercise(mockWords, 3)
    expect(result.german).toHaveLength(3)
    expect(result.english).toHaveLength(3)
  })

  it('German and English columns contain the same words in different order', () => {
    const result = generateMatchExercise(mockWords, 3)
    const germanIds = result.german.map((w) => w.id).sort()
    const englishIds = result.english.map((w) => w.id).sort()
    expect(germanIds).toEqual(englishIds)
  })

  it('exercise store submitAnswer records match result', () => {
    const store = useExerciseStore()
    store.exerciseProgress.set('s-001', {
      exerciseId: 's-001',
      exerciseType: 'match',
      attempts: 0,
      correctCount: 0,
      lastAttempted: new Date().toISOString(),
      needsReview: false,
    })
    store.submitAnswer('s-001', 'matched', true)
    const progress = store.exerciseProgress.get('s-001')
    expect(progress!.attempts).toBe(1)
    expect(progress!.correctCount).toBe(1)
  })
})
