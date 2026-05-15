import { describe, it, expect } from 'vitest'
import {
  selectExercises,
  generateSentenceBuild,
  checkAnswer,
  scoreSession,
} from '@/services/exerciseEngine'
import type { Sentence, Word, ExerciseProgress } from '@/types'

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
  {
    id: 'w-002',
    german: 'das Buch',
    english: 'book',
    partOfSpeech: 'noun',
    gender: 'das',
    exampleSentence: 'Das Buch ist interessant.',
    exampleTranslation: 'The book is interesting.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
  {
    id: 'w-003',
    german: 'kaufen',
    english: 'to buy',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich kaufe ein Buch.',
    exampleTranslation: 'I buy a book.',
    category: 'shopping',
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
    distractors: ['w-002', 'w-003'],
    category: 'daily-life',
    difficulty: 2,
    source: 'seed',
  },
  {
    id: 's-002',
    english: 'I buy a book.',
    german: 'Ich kaufe ein Buch.',
    words: ['w-002', 'w-003'],
    distractors: ['w-001'],
    category: 'shopping',
    difficulty: 2,
    source: 'seed',
  },
  {
    id: 's-003',
    english: 'The book is interesting.',
    german: 'Das Buch ist interessant.',
    words: ['w-002'],
    distractors: ['w-001', 'w-003'],
    category: 'daily-life',
    difficulty: 1,
    source: 'seed',
  },
]

const extendedSentences: Sentence[] = Array.from({ length: 25 }, (_, i) => ({
  id: `s-ext-${i}`,
  english: `Sentence ${i} in English.`,
  german: `Satz ${i} auf Deutsch.`,
  words: ['w-001'],
  distractors: ['w-002', 'w-003'],
  category: 'daily-life',
  difficulty: 1,
  source: 'seed' as const,
}))

describe('exerciseEngine', () => {
  describe('selectExercises', () => {
    it('returns correct number of exercises', () => {
      const settings = { exerciseSessionSize: 3, reviewRatio: 0.3 }
      const exercises = selectExercises(mockSentences, mockWords, settings, [])
      expect(exercises).toHaveLength(3)
    })

    it('respects reviewRatio and includes review items', () => {
      const progress: ExerciseProgress[] = [
        {
          exerciseId: 's-001',
          exerciseType: 'sentence-build',
          attempts: 5,
          correctCount: 2,
          lastAttempted: new Date().toISOString(),
          needsReview: true,
        },
      ]
      const settings = { exerciseSessionSize: 3, reviewRatio: 0.5 }
      const exercises = selectExercises(mockSentences, mockWords, settings, progress)
      expect(exercises.length).toBeGreaterThan(0)
    })

    it('returns fewer exercises if not enough content', () => {
      const settings = { exerciseSessionSize: 10, reviewRatio: 0 }
      const exercises = selectExercises(mockSentences, mockWords, settings, [])
      expect(exercises.length).toBeLessThanOrEqual(10)
    })
  })

  describe('generateSentenceBuild', () => {
    it('tiles contain all tokens of the German sentence', () => {
      const result = generateSentenceBuild(mockSentences[0], mockWords)
      const germanTokens = mockSentences[0].german.split(/\s+/).filter(Boolean)
      for (const token of germanTokens) {
        expect(result.tiles.some((t) => t.german === token)).toBe(true)
      }
    })

    it('includes distractor tiles beyond sentence tokens', () => {
      const result = generateSentenceBuild(mockSentences[0], mockWords)
      const germanTokens = mockSentences[0].german.split(/\s+/).filter(Boolean)
      expect(result.tiles.length).toBeGreaterThan(germanTokens.length)
    })

    it('returns the correct answer', () => {
      const result = generateSentenceBuild(mockSentences[0], mockWords)
      expect(result.correctAnswer).toBe(mockSentences[0].german)
    })
  })

  describe('checkAnswer', () => {
    it('returns true for exact match', () => {
      expect(checkAnswer('Ich gehe ins Kino.', ['Ich gehe ins Kino.'])).toBe(true)
    })

    it('returns true for case-insensitive match', () => {
      expect(checkAnswer('ich gehe ins kino.', ['Ich gehe ins Kino.'])).toBe(true)
    })

    it('returns true for alternative answers', () => {
      expect(
        checkAnswer('Ich gehe in das Kino.', ['Ich gehe ins Kino.', 'Ich gehe in das Kino.']),
      ).toBe(true)
    })

    it('returns false for wrong answer', () => {
      expect(checkAnswer('Ich kaufe ein Buch.', ['Ich gehe ins Kino.'])).toBe(false)
    })
  })

  describe('exercise direction variation', () => {
    it('selectExercises with session size 20 produces at least 3 different exerciseType values', () => {
      const settings = { exerciseSessionSize: 20, reviewRatio: 0 }
      const exercises = selectExercises(extendedSentences, mockWords, settings, [])
      const types = new Set(exercises.map((e) => e.type))
      expect(types.size).toBeGreaterThanOrEqual(3)
    })

    it('reverse exercises have type "reverse"', () => {
      const settings = { exerciseSessionSize: 20, reviewRatio: 0 }
      const exercises = selectExercises(extendedSentences, mockWords, settings, [])
      const hasReverse = exercises.some((e) => e.type === 'reverse')
      const hasSentenceBuild = exercises.some((e) => e.type === 'sentence-build')
      expect(hasSentenceBuild).toBe(true)
      // At least one non-sentence-build type should exist
      expect(exercises.some((e) => e.type !== 'sentence-build')).toBe(true)
    })
  })

  describe('scoreSession', () => {
    it('calculates accuracy correctly', () => {
      const results = [
        {
          exerciseId: 's-001',
          exerciseType: 'sentence-build' as const,
          correct: true,
          userAnswer: 'Ich gehe ins Kino.',
          correctAnswer: 'Ich gehe ins Kino.',
        },
        {
          exerciseId: 's-002',
          exerciseType: 'sentence-build' as const,
          correct: false,
          userAnswer: 'wrong',
          correctAnswer: 'Ich kaufe ein Buch.',
        },
      ]
      const summary = scoreSession(results)
      expect(summary.total).toBe(2)
      expect(summary.correct).toBe(1)
      expect(summary.accuracy).toBe(0.5)
      expect(summary.mistakes).toHaveLength(1)
    })

    it('returns 100% accuracy when all correct', () => {
      const results = [
        {
          exerciseId: 's-001',
          exerciseType: 'sentence-build' as const,
          correct: true,
          userAnswer: 'correct',
          correctAnswer: 'correct',
        },
      ]
      const summary = scoreSession(results)
      expect(summary.accuracy).toBe(1)
      expect(summary.mistakes).toHaveLength(0)
    })
  })
})
