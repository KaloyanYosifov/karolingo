import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// Mock the API layer so no real fetch happens when the flashcard store
// persists cards/decks through its actions.
vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

import { useFrenzyStore } from '@/stores/frenzy'
import { useFlashcardStore } from '@/stores/flashcard'

// Seed a deck with cards (all due so they get selected) and return the deck id.
function seedDeck(count = 3): { deckId: string; cardIds: string[] } {
  const fc = useFlashcardStore()
  const deck = fc.createDeck({ name: 'Frenzy Deck' })
  const cardIds: string[] = []
  for (let i = 0; i < count; i++) {
    const card = fc.addCard({ front: `front-${i}`, back: `back-${i}`, deckId: deck.id })
    // Make it due in the past so selectCardsForFrenzy picks it up.
    fc.cards.get(card.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
    cardIds.push(card.id)
  }
  return { deckId: deck.id, cardIds }
}

describe('frenzyStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  describe('startSession', () => {
    it('creates an active session with selected cards', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      const session = store.startSession([deckId])
      expect(session.status).toBe('active')
      expect(session.cardOrder.length).toBe(3)
      expect(store.activeSession!.id).toBe(session.id)
      expect(store.isSessionActive).toBe(true)
    })

    it('abandons an existing active session and pushes it to history', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      const first = store.startSession([deckId])
      expect(store.sessionHistory).toHaveLength(0)
      const second = store.startSession([deckId])
      expect(first.status).toBe('abandoned')
      expect(first.completedAt).not.toBeNull()
      expect(store.sessionHistory).toHaveLength(1)
      expect(store.sessionHistory[0].id).toBe(first.id)
      expect(store.activeSession!.id).toBe(second.id)
    })

    it('respects sessionSize when selecting cards', () => {
      const { deckId } = seedDeck(10)
      const store = useFrenzyStore()
      store.updateSettings({ sessionSize: 4 })
      const session = store.startSession([deckId])
      expect(session.cardOrder).toHaveLength(4)
    })
  })

  describe('answerCard', () => {
    it('handles a correct answer: streak, combo, score', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      store.startSession([deckId])
      const card = store.currentCard!
      const result = store.answerCard(card.back)
      expect(result.isCorrect).toBe(true)
      expect(store.activeSession!.streak).toBe(1)
      expect(store.activeSession!.bestStreak).toBe(1)
      expect(store.activeSession!.score).toBeGreaterThan(0)
      expect(result.pointsEarned).toBeGreaterThan(0)
    })

    it('raises the combo multiplier as the streak grows', () => {
      const { deckId } = seedDeck(5)
      const store = useFrenzyStore()
      store.startSession([deckId])
      // Answer 3 correctly to hit a 2x multiplier (streak >= 3).
      for (let i = 0; i < 3; i++) {
        const card = store.currentCard!
        store.answerCard(card.back)
      }
      expect(store.activeSession!.streak).toBe(3)
      expect(store.activeSession!.comboMultiplier).toBe(2)
    })

    it('resets streak and combo on an incorrect answer', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      store.startSession([deckId])
      const card = store.currentCard!
      store.answerCard(card.back) // correct -> streak 1
      expect(store.activeSession!.streak).toBe(1)
      const result = store.answerCard('definitely wrong')
      expect(result.isCorrect).toBe(false)
      expect(result.pointsEarned).toBe(0)
      expect(store.activeSession!.streak).toBe(0)
      expect(store.activeSession!.comboMultiplier).toBe(1)
    })

    it('advances currentIndex and completes the session on the last card', () => {
      const { deckId } = seedDeck(2)
      const store = useFrenzyStore()
      store.startSession([deckId])
      store.answerCard(store.currentCard!.back)
      expect(store.activeSession!.currentIndex).toBe(1)
      expect(store.activeSession!.status).toBe('active')
      store.answerCard(store.currentCard!.back)
      expect(store.activeSession!.currentIndex).toBe(2)
      expect(store.activeSession!.status).toBe('completed')
      expect(store.activeSession!.completedAt).not.toBeNull()
    })

    it('throws when there is no active session', () => {
      const store = useFrenzyStore()
      expect(() => store.answerCard('x')).toThrow('No active session')
    })
  })

  describe('expireCard', () => {
    it('records a timed-out result and resets the streak', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      store.startSession([deckId])
      store.answerCard(store.currentCard!.back) // streak 1
      const result = store.expireCard()
      expect(result.timedOut).toBe(true)
      expect(result.isCorrect).toBe(false)
      expect(result.pointsEarned).toBe(0)
      expect(result.quality).toBe(0)
      expect(store.activeSession!.streak).toBe(0)
      expect(store.activeSession!.comboMultiplier).toBe(1)
    })

    it('throws when there is no active session', () => {
      const store = useFrenzyStore()
      expect(() => store.expireCard()).toThrow('No active session')
    })
  })

  describe('endSession', () => {
    it('returns null when there is no session', () => {
      const store = useFrenzyStore()
      expect(store.endSession()).toBeNull()
    })

    it('marks an active session abandoned when not finished', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      store.startSession([deckId])
      const ended = store.endSession()
      expect(ended!.status).toBe('abandoned')
      expect(store.activeSession).toBeNull()
      expect(store.sessionHistory).toHaveLength(1)
    })

    it('marks an active session completed when all cards are answered', () => {
      const { deckId } = seedDeck(1)
      const store = useFrenzyStore()
      store.startSession([deckId])
      store.answerCard(store.currentCard!.back) // index reaches length -> completed inside finishCard
      // status already completed; endSession keeps it and pushes to history.
      const ended = store.endSession()
      expect(ended!.status).toBe('completed')
      expect(store.activeSession).toBeNull()
    })
  })

  describe('resumeSession', () => {
    it('returns the active session when one is active', () => {
      const { deckId } = seedDeck(2)
      const store = useFrenzyStore()
      const session = store.startSession([deckId])
      expect(store.resumeSession()!.id).toBe(session.id)
    })

    it('returns null when there is no active session', () => {
      const store = useFrenzyStore()
      expect(store.resumeSession()).toBeNull()
    })
  })

  describe('updateSettings clamping', () => {
    it('clamps timerDuration to the 3-30 range', () => {
      const store = useFrenzyStore()
      store.updateSettings({ timerDuration: 1 })
      expect(store.settings.timerDuration).toBe(3)
      store.updateSettings({ timerDuration: 99 })
      expect(store.settings.timerDuration).toBe(30)
      store.updateSettings({ timerDuration: 15 })
      expect(store.settings.timerDuration).toBe(15)
    })

    it('clamps sessionSize to the 1-50 range', () => {
      const store = useFrenzyStore()
      store.updateSettings({ sessionSize: 0 })
      expect(store.settings.sessionSize).toBe(1)
      store.updateSettings({ sessionSize: 999 })
      expect(store.settings.sessionSize).toBe(50)
      store.updateSettings({ sessionSize: 25 })
      expect(store.settings.sessionSize).toBe(25)
    })

    it('merges partial settings without clobbering others', () => {
      const store = useFrenzyStore()
      store.updateSettings({ direction: 'back-to-front' })
      expect(store.settings.direction).toBe('back-to-front')
      expect(store.settings.timerDuration).toBe(10)
    })
  })

  describe('pushHistory cap', () => {
    it('caps session history at HISTORY_CAP (50)', () => {
      const { deckId } = seedDeck(1)
      const store = useFrenzyStore()
      // Each endSession pushes one entry to history.
      for (let i = 0; i < 55; i++) {
        store.startSession([deckId])
        store.endSession()
      }
      expect(store.sessionHistory.length).toBe(50)
    })
  })

  describe('computed properties', () => {
    it('currentCard reflects the card at currentIndex and is null with no session', () => {
      const { deckId, cardIds } = seedDeck(2)
      const store = useFrenzyStore()
      expect(store.currentCard).toBeNull()
      const session = store.startSession([deckId])
      expect(store.currentCard!.id).toBe(session.cardOrder[0])
      expect(cardIds).toContain(store.currentCard!.id)
    })

    it('answerField/promptField default to back/front for front-to-back', () => {
      const store = useFrenzyStore()
      expect(store.answerField).toBe('back')
      expect(store.promptField).toBe('front')
    })

    it('answerField/promptField flip for back-to-front sessions', () => {
      const { deckId } = seedDeck(2)
      const store = useFrenzyStore()
      store.updateSettings({ direction: 'back-to-front' })
      store.startSession([deckId])
      expect(store.answerField).toBe('front')
      expect(store.promptField).toBe('back')
      // answerCard should now check against the card front.
      const card = store.currentCard!
      const result = store.answerCard(card.front)
      expect(result.isCorrect).toBe(true)
    })

    it('progress reflects fraction of cards completed', () => {
      const { deckId } = seedDeck(4)
      const store = useFrenzyStore()
      expect(store.progress).toBe(0)
      store.startSession([deckId])
      expect(store.progress).toBe(0)
      store.answerCard(store.currentCard!.back)
      expect(store.progress).toBe(25)
    })

    it('isSessionActive is false after the session is abandoned/ended', () => {
      const { deckId } = seedDeck(2)
      const store = useFrenzyStore()
      store.startSession([deckId])
      expect(store.isSessionActive).toBe(true)
      store.endSession()
      expect(store.isSessionActive).toBe(false)
    })

    it('incorrectCards lists only wrong results with their card', () => {
      const { deckId } = seedDeck(3)
      const store = useFrenzyStore()
      expect(store.incorrectCards).toEqual([])
      store.startSession([deckId])
      store.answerCard(store.currentCard!.back) // correct
      const wrongCardId = store.currentCard!.id
      store.answerCard('totally wrong') // incorrect
      const incorrect = store.incorrectCards
      expect(incorrect).toHaveLength(1)
      expect(incorrect[0].cardId).toBe(wrongCardId)
      expect(incorrect[0].card!.id).toBe(wrongCardId)
    })
  })
})
