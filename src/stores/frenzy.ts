import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { FrenzySession, FrenzyCardResult, FrenzySettings, Flashcard } from '@/types'
import { useFlashcardStore } from './flashcard'
import {
  selectCardsForFrenzy,
  checkFrenzyAnswer,
  calculatePoints,
  getComboMultiplier,
  deriveQuality,
} from '@/services/frenzyEngine'
import { mapSetSerializer } from './persistSerializer'

const DEFAULT_SETTINGS: FrenzySettings = {
  timerDuration: 10,
  answerMode: 'auto',
  direction: 'front-to-back',
  sessionSize: 20,
  selectedDeckIds: [],
}

export const useFrenzyStore = defineStore(
  'frenzy',
  () => {
    const activeSession = ref<FrenzySession | null>(null)
    const settings = ref<FrenzySettings>({ ...DEFAULT_SETTINGS })
    const sessionHistory = ref<FrenzySession[]>([])

    const flashcardStore = useFlashcardStore()

    if (!settings.value.direction) {
      settings.value.direction = DEFAULT_SETTINGS.direction
    }

    const answerField = computed<'front' | 'back'>(() => {
      const dir = activeSession.value?.settings.direction ?? settings.value.direction
      return dir === 'back-to-front' ? 'front' : 'back'
    })

    const promptField = computed<'front' | 'back'>(() => {
      return answerField.value === 'front' ? 'back' : 'front'
    })

    const currentCard = computed<Flashcard | null>(() => {
      if (!activeSession.value) return null
      const cardId = activeSession.value.cardOrder[activeSession.value.currentIndex] as string | undefined
      if (!cardId) return null
      return flashcardStore.cards.get(cardId) ?? null
    })

    const progress = computed(() => {
      if (!activeSession.value) return 0
      const total = activeSession.value.cardOrder.length
      return total > 0 ? (activeSession.value.currentIndex / total) * 100 : 0
    })

    const isSessionActive = computed(
      () => activeSession.value !== null && activeSession.value.status === 'active',
    )

    const sessionSummary = computed(() => {
      const session = activeSession.value
      if (!session) return null
      const total = session.results.length
      const correct = session.results.filter((r) => r.isCorrect).length
      return {
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        bestStreak: session.bestStreak,
        totalScore: session.score,
        cardsReviewed: total,
        incorrectCards: session.results.filter((r) => !r.isCorrect),
      }
    })

    const incorrectCards = computed(() => {
      const session = activeSession.value
      if (!session) return []
      return session.results
        .filter((r) => !r.isCorrect)
        .map((r) => ({
          ...r,
          card: flashcardStore.cards.get(r.cardId) ?? null,
        }))
    })

    function startSession(deckIds: string[]): FrenzySession {
      if (activeSession.value && activeSession.value.status === 'active') {
        activeSession.value.status = 'abandoned'
        activeSession.value.completedAt = new Date().toISOString()
        sessionHistory.value.push({ ...activeSession.value })
      }

      const cardOrder = selectCardsForFrenzy({
        deckIds,
        cards: flashcardStore.cards,
        maxCards: settings.value.sessionSize,
      })

      const session: FrenzySession = {
        id: `frenzy-${Date.now()}`,
        deckIds,
        cardOrder,
        currentIndex: 0,
        results: [],
        score: 0,
        streak: 0,
        bestStreak: 0,
        comboMultiplier: 1,
        settings: { ...settings.value },
        status: 'active',
        startedAt: new Date().toISOString(),
        completedAt: null,
      }

      activeSession.value = session
      return session
    }

    function answerCard(userAnswer: string): FrenzyCardResult {
      const session = activeSession.value
      if (!session) throw new Error('No active session')

      const card = currentCard.value
      if (!card) throw new Error('No current card')

      const responseTimeMs = Date.now() - new Date(session.startedAt).getTime()
      const correctAnswer = card[answerField.value]
      const isCorrect = checkFrenzyAnswer(userAnswer, correctAnswer)
      const timerDurationMs = session.settings.timerDuration * 1000

      if (isCorrect) {
        session.streak++
        if (session.streak > session.bestStreak) {
          session.bestStreak = session.streak
        }
        session.comboMultiplier = getComboMultiplier(session.streak)
      } else {
        session.streak = 0
        session.comboMultiplier = 1
      }

      const pointsEarned = calculatePoints(isCorrect, responseTimeMs, session.comboMultiplier)
      session.score += pointsEarned

      const quality = deriveQuality(isCorrect, responseTimeMs, timerDurationMs)

      const result: FrenzyCardResult = {
        cardId: card.id,
        userAnswer,
        correctAnswer,
        isCorrect,
        responseTimeMs,
        timedOut: false,
        pointsEarned,
        quality,
      }

      session.results.push(result)
      flashcardStore.reviewCard(card.id, quality)

      session.currentIndex++
      if (session.currentIndex >= session.cardOrder.length) {
        session.status = 'completed'
        session.completedAt = new Date().toISOString()
      }

      return result
    }

    function expireCard(): FrenzyCardResult {
      const session = activeSession.value
      if (!session) throw new Error('No active session')

      const card = currentCard.value
      if (!card) throw new Error('No current card')

      session.streak = 0
      session.comboMultiplier = 1

      const result: FrenzyCardResult = {
        cardId: card.id,
        userAnswer: '',
        correctAnswer: card[answerField.value],
        isCorrect: false,
        responseTimeMs: session.settings.timerDuration * 1000,
        timedOut: true,
        pointsEarned: 0,
        quality: 0,
      }

      session.results.push(result)
      flashcardStore.reviewCard(card.id, 0)

      session.currentIndex++
      if (session.currentIndex >= session.cardOrder.length) {
        session.status = 'completed'
        session.completedAt = new Date().toISOString()
      }

      return result
    }

    function endSession(): FrenzySession | null {
      const session = activeSession.value
      if (!session) return null

      if (session.status === 'active') {
        session.status =
          session.currentIndex >= session.cardOrder.length ? 'completed' : 'abandoned'
        session.completedAt = new Date().toISOString()
      }

      sessionHistory.value.push({ ...session })
      const ended = { ...session }
      activeSession.value = null
      return ended
    }

    function resumeSession(): FrenzySession | null {
      if (activeSession.value && activeSession.value.status === 'active') {
        return activeSession.value
      }
      return null
    }

    function updateSettings(partial: Partial<FrenzySettings>) {
      const merged = { ...settings.value, ...partial }
      if (merged.timerDuration < 3) merged.timerDuration = 3
      if (merged.timerDuration > 30) merged.timerDuration = 30
      if (merged.sessionSize < 1) merged.sessionSize = 1
      if (merged.sessionSize > 50) merged.sessionSize = 50
      settings.value = merged
    }

    function clearHistory() {
      sessionHistory.value = []
    }

    return {
      activeSession,
      settings,
      sessionHistory,
      currentCard,
      answerField,
      promptField,
      progress,
      isSessionActive,
      sessionSummary,
      incorrectCards,
      startSession,
      answerCard,
      expireCard,
      endSession,
      resumeSession,
      updateSettings,
      clearHistory,
    }
  },
  {
    persist: {
      serializer: mapSetSerializer,
    },
  },
)
