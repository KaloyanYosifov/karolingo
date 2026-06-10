import { describe, it, expect } from 'vitest'
import {
  selectExercises,
  generateFillBlank,
  generateReverseExercise,
  generateMatchExercise,
} from '@/services/exerciseEngine'
import type { Sentence, Word, ExerciseProgress } from '@/types'

const words: Word[] = [
  {
    id: 'w-001', german: 'gehen', english: 'to go', partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe.', exampleTranslation: 'I go.',
    category: 'daily-life', level: 'B1', source: 'seed',
  },
  {
    id: 'w-002', german: 'Buch', english: 'book', partOfSpeech: 'noun', gender: 'das',
    exampleSentence: 'Das Buch.', exampleTranslation: 'The book.',
    category: 'daily-life', level: 'B1', source: 'seed',
  },
  {
    id: 'w-003', german: 'kaufen', english: 'buy', partOfSpeech: 'verb',
    exampleSentence: 'Ich kaufe.', exampleTranslation: 'I buy.',
    category: 'shopping', level: 'B1', source: 'seed',
  },
]

const daily: Sentence = {
  id: 's-daily', english: 'I go to the cinema.', german: 'Ich gehe ins Kino.',
  words: ['w-001'], distractors: ['w-002', 'w-003'], category: 'daily-life',
  difficulty: 2, source: 'seed',
}
const shopping: Sentence = {
  id: 's-shop', english: 'I buy a book.', german: 'Ich kaufe ein Buch.',
  words: ['w-002', 'w-003'], distractors: ['w-001'], category: 'shopping',
  difficulty: 2, source: 'seed',
}

describe('exerciseEngine — additional branches', () => {
  describe('selectExercises category filtering', () => {
    it('keeps only sentences in the preferred categories when matches exist', () => {
      const exercises = selectExercises(
        [daily, shopping],
        words,
        { exerciseSessionSize: 5, reviewRatio: 0, preferredCategories: ['shopping'] },
        [],
      )
      expect(exercises.length).toBeGreaterThan(0)
      expect(exercises.every((e) => e.sentence.category === 'shopping')).toBe(true)
    })

    it('falls back to all sentences when no sentence matches the preferred categories', () => {
      const exercises = selectExercises(
        [daily, shopping],
        words,
        { exerciseSessionSize: 5, reviewRatio: 0, preferredCategories: ['nonexistent'] },
        [],
      )
      expect(exercises.length).toBe(2)
    })

    it('places review items into the session up to the review ratio', () => {
      const progress: ExerciseProgress[] = [
        {
          exerciseId: 's-daily', exerciseType: 'sentence-build', attempts: 3,
          correctCount: 0, lastAttempted: new Date().toISOString(), needsReview: true,
        },
      ]
      const exercises = selectExercises(
        [daily, shopping],
        words,
        { exerciseSessionSize: 2, reviewRatio: 0.5 },
        progress,
      )
      const reviewItem = exercises.find((e) => e.id === 's-daily')
      expect(reviewItem).toBeDefined()
      expect(reviewItem!.type).toBe('sentence-build')
    })
  })

  describe('generateFillBlank', () => {
    it('returns null when the sentence has no resolvable words', () => {
      const sentence: Sentence = { ...daily, words: ['missing-id'] }
      expect(generateFillBlank(sentence, words)).toBeNull()
    })

    it('returns null when the target word cannot be located in the sentence text', () => {
      // Word "kaufen" is not present anywhere in the German text "Ich gehe ins Kino."
      const sentence: Sentence = { ...daily, words: ['w-003'] }
      expect(generateFillBlank(sentence, words)).toBeNull()
    })

    it('produces a blanked sentence, options and the correct word id', () => {
      const sentence: Sentence = {
        ...daily, words: ['w-002'], german: 'Das Buch ist gut.', distractors: ['w-001', 'w-003'],
      }
      const result = generateFillBlank(sentence, words)
      expect(result).not.toBeNull()
      expect(result!.sentenceWithBlank).toContain('___')
      expect(result!.correctWordId).toBe('w-002')
      expect(result!.options.length).toBeGreaterThanOrEqual(1)
      expect(result!.options.length).toBeLessThanOrEqual(4)
      expect(result!.options.some((o) => o.id === 'w-002')).toBe(true)
    })
  })

  describe('generateReverseExercise', () => {
    it('tiles cover all English tokens and the answer is the English sentence', () => {
      const result = generateReverseExercise(daily, words)
      expect(result.correctAnswer).toBe(daily.english)
      expect(result.englishPrompt).toBe(daily.german)
      for (const token of daily.english.split(/\s+/).filter(Boolean)) {
        expect(result.tiles.some((t) => t.german === token)).toBe(true)
      }
    })

    it('drops distractor tiles that duplicate an existing English token (dedupe)', () => {
      // distractor w-001 has english "to go"; first token "to" already appears in
      // "I go to the cinema." so the distractor tile is skipped.
      const sentence: Sentence = { ...daily, distractors: ['w-001'] }
      const result = generateReverseExercise(sentence, words)
      const distractorTiles = result.tiles.filter((t) => t.id.includes('-d-'))
      expect(distractorTiles.every((t) => t.german.toLowerCase() !== 'to')).toBe(true)
    })
  })

  describe('generateMatchExercise', () => {
    it('limits the columns to the requested count', () => {
      const result = generateMatchExercise(words, 2)
      expect(result.german).toHaveLength(2)
      expect(result.english).toHaveLength(2)
    })
  })

  describe('assignExerciseTypes distribution (via selectExercises)', () => {
    it('produces sentence-build, match, fill-blank and reverse across a large session', () => {
      const many: Sentence[] = Array.from({ length: 30 }, (_, i) => ({
        id: `s-${i}`, english: `Sentence ${i} here now.`, german: `Satz ${i} hier nun.`,
        words: ['w-001'], distractors: ['w-002', 'w-003'], category: 'daily-life',
        difficulty: 1, source: 'seed' as const,
      }))
      const exercises = selectExercises(many, words, { exerciseSessionSize: 30, reviewRatio: 0 }, [])
      const types = new Set(exercises.map((e) => e.type))
      expect(types.has('sentence-build')).toBe(true)
      expect(types.has('match')).toBe(true)
      expect(types.has('fill-blank')).toBe(true)
      expect(types.has('reverse')).toBe(true)
    })
  })
})
