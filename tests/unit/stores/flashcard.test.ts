import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useFlashcardStore } from '@/stores/flashcard'
import type { MistakeEntry } from '@/types'

describe('Flashcard Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('createDeck adds a deck', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Vocabulary', description: 'My vocab' })
    expect(store.decks.has(deck.id)).toBe(true)
    expect(store.decks.get(deck.id)!.name).toBe('Vocabulary')
  })

  it('addCard adds a card to a deck', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const card = store.addCard({ front: 'gehen', back: 'to go', deckId: deck.id })
    expect(store.cards.has(card.id)).toBe(true)
    expect(store.cards.get(card.id)!.front).toBe('gehen')
  })

  it('reviewCard updates SR metadata', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const card = store.addCard({ front: 'gehen', back: 'to go', deckId: deck.id })
    store.reviewCard(card.id, 4)
    const updated = store.cards.get(card.id)!
    expect(updated.repetition).toBe(1)
    expect(updated.interval).toBe(1)
  })

  it('getDueCards returns only cards with dueDate <= today', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const pastDue = store.addCard({ front: 'a', back: 'b', deckId: deck.id })
    store.cards.get(pastDue.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
    const future = store.addCard({ front: 'c', back: 'd', deckId: deck.id })
    store.cards.get(future.id)!.dueDate = new Date(Date.now() + 86400000 * 3).toISOString()
    const due = store.getDueCards(deck.id)
    expect(due).toHaveLength(1)
    expect(due[0].id).toBe(pastDue.id)
  })

  it('autoGenerateFromMistake creates a card in Mistakes deck', () => {
    const store = useFlashcardStore()
    const mistake: MistakeEntry = {
      id: 'm-001',
      mistake: 'Ich gehe nicht.',
      correction: 'Ich gehe nicht hin.',
      rule: 'separable verbs',
      category: 'grammar',
      timestamp: new Date().toISOString(),
    }
    store.autoGenerateFromMistake(mistake)
    const mistakeDeck = Array.from(store.decks.values()).find((d) => d.name === 'Mistakes')
    expect(mistakeDeck).toBeDefined()
    const cards = Array.from(store.cards.values()).filter((c) => c.deckId === mistakeDeck!.id)
    expect(cards.length).toBeGreaterThan(0)
  })

  it('deleteCard removes card', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const card = store.addCard({ front: 'x', back: 'y', deckId: deck.id })
    store.deleteCard(card.id)
    expect(store.cards.has(card.id)).toBe(false)
  })

  it('deleteDeck cascades and removes cards in deck', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    store.addCard({ front: 'a', back: 'b', deckId: deck.id })
    store.addCard({ front: 'c', back: 'd', deckId: deck.id })
    store.deleteDeck(deck.id)
    expect(store.decks.has(deck.id)).toBe(false)
    const remaining = Array.from(store.cards.values()).filter((c) => c.deckId === deck.id)
    expect(remaining).toHaveLength(0)
  })
})
