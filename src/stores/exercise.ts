import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ExerciseProgress, SessionResult, SessionSummary, Sentence, Word } from '@/types'
import { selectExercises, scoreSession, type ExerciseItem } from '@/services/exerciseEngine'
import { useSettingsStore } from './settings'
import { useFlashcardStore } from './flashcard'
import { mapSetSerializer } from './persistSerializer'

export const useExerciseStore = defineStore(
  'exercise',
  () => {
    const currentSession = ref<ExerciseItem[]>([])
    const sessionResults = ref<SessionResult[]>([])
    const exerciseProgress = ref<Map<string, ExerciseProgress>>(new Map())
    const sessionHistory = ref<SessionSummary[]>([])
    const sentences = ref<Sentence[]>([])
    const words = ref<Word[]>([])

    function startSession(sentenceList: Sentence[], wordList: Word[]) {
      sentences.value = sentenceList
      words.value = wordList
      sessionResults.value = []

      const settings = useSettingsStore()
      const progress = Array.from(exerciseProgress.value.values())
      currentSession.value = selectExercises(sentenceList, wordList, settings, progress)
    }

    function submitAnswer(exerciseId: string, userAnswer: string, correct: boolean) {
      const exercise = currentSession.value.find((e) => e.id === exerciseId)
      const existingProgress = exerciseProgress.value.get(exerciseId)
      const exerciseType = exercise?.type ?? existingProgress?.exerciseType ?? 'sentence-build'

      const result: SessionResult = {
        exerciseId,
        exerciseType,
        correct,
        userAnswer,
        correctAnswer: exercise?.sentence.german ?? '',
      }
      sessionResults.value.push(result)

      if (!correct && exercise) {
        const flashcardStore = useFlashcardStore()
        flashcardStore.autoGenerateFromMistake({
          id: `exercise-mistake-${exerciseId}-${Date.now()}`,
          mistake: userAnswer || 'No answer',
          correction: exercise.sentence.german,
          rule: exercise.sentence.grammarFocus ?? '',
          category: exercise.sentence.category,
          timestamp: new Date().toISOString(),
          reviewedCount: 0,
          agentId: 'exercise',
        })
      }

      if (existingProgress) {
        existingProgress.attempts++
        if (correct) existingProgress.correctCount++
        existingProgress.lastAttempted = new Date().toISOString()
        existingProgress.needsReview = existingProgress.correctCount / existingProgress.attempts < 0.7
        exerciseProgress.value.set(exerciseId, existingProgress)
      } else {
        exerciseProgress.value.set(exerciseId, {
          exerciseId,
          exerciseType,
          attempts: 1,
          correctCount: correct ? 1 : 0,
          lastAttempted: new Date().toISOString(),
          needsReview: false,
        })
      }
    }

    function completeSession(): SessionSummary | null {
      if (sessionResults.value.length === 0) return null
      const summary = scoreSession(sessionResults.value)
      sessionHistory.value.push(summary)
      currentSession.value = []
      return summary
    }

    function getReviewItems(): ExerciseProgress[] {
      return Array.from(exerciseProgress.value.values()).filter((p) => p.needsReview)
    }

    function addSentence(sentence: Sentence) {
      if (!sentences.value.some((s) => s.id === sentence.id)) {
        sentences.value.push(sentence)
      }
    }

    function addWord(word: Word) {
      if (!words.value.some((w) => w.id === word.id)) {
        words.value.push(word)
      }
    }

    return {
      currentSession,
      sessionResults,
      exerciseProgress,
      sessionHistory,
      sentences,
      words,
      startSession,
      submitAnswer,
      completeSession,
      getReviewItems,
      addSentence,
      addWord,
    }
  },
  {
    persist: {
      serializer: mapSetSerializer,
      afterHydrate: (ctx) => {
        if (!(ctx.store.exerciseProgress instanceof Map)) {
          ctx.store.exerciseProgress = new Map(
            Object.entries(ctx.store.exerciseProgress ?? {}),
          )
        }
      },
    },
  },
)
