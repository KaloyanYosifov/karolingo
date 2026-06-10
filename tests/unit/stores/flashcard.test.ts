import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { apiPersist, apiDelete } from '@/services/api'
import { useFlashcardStore } from '@/stores/flashcard'
import type { MistakeEntry, Word, ColloquialPhrase } from '@/types'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

const mockedApiPersist = vi.mocked(apiPersist)
const mockedApiDelete = vi.mocked(apiDelete)

describe('Flashcard Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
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

  it('deleteDeck calls apiDelete for the deck', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    mockedApiDelete.mockClear()
    store.deleteDeck(deck.id)
    expect(mockedApiDelete).toHaveBeenCalledWith(`/api/flashcards/decks/${deck.id}`)
  })

  it('deleteCard calls apiDelete for the card', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const card = store.addCard({ front: 'x', back: 'y', deckId: deck.id })
    mockedApiDelete.mockClear()
    store.deleteCard(card.id)
    expect(store.cards.has(card.id)).toBe(false)
    expect(mockedApiDelete).toHaveBeenCalledWith(`/api/flashcards/${card.id}`)
  })

  it('getDueCards excludes cards due in the future', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Test' })
    const future = store.addCard({ front: 'f', back: 'g', deckId: deck.id })
    store.cards.get(future.id)!.dueDate = new Date(Date.now() + 86400000 * 5).toISOString()
    expect(store.getDueCards(deck.id)).toHaveLength(0)
  })

  it('getDueCounts counts due cards per deck and ignores future ones', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Counts' })
    const past = store.addCard({ front: 'a', back: 'b', deckId: deck.id })
    store.cards.get(past.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
    const future = store.addCard({ front: 'c', back: 'd', deckId: deck.id })
    store.cards.get(future.id)!.dueDate = new Date(Date.now() + 86400000 * 5).toISOString()
    const counts = store.getDueCounts()
    expect(counts.get(deck.id)).toBe(1)
  })

  it('getOrCreateAutoDeck returns existing auto deck on second call', () => {
    const store = useFlashcardStore()
    const first = store.getOrCreateAutoDeck('Mistakes')
    expect(first.isAutoGenerated).toBe(true)
    const second = store.getOrCreateAutoDeck('Mistakes')
    expect(second.id).toBe(first.id)
    const matching = Array.from(store.decks.values()).filter((d) => d.name === 'Mistakes')
    expect(matching).toHaveLength(1)
  })

  it('autoGenerateFromMistake dedupes by sourceId', () => {
    const store = useFlashcardStore()
    const mistake: MistakeEntry = {
      id: 'm-dup',
      mistake: 'A',
      correction: 'B',
      rule: 'rule',
      category: 'grammar',
      timestamp: new Date().toISOString(),
    }
    store.autoGenerateFromMistake(mistake)
    store.autoGenerateFromMistake(mistake)
    const deck = Array.from(store.decks.values()).find((d) => d.name === 'Mistakes')!
    const cards = Array.from(store.cards.values()).filter((c) => c.deckId === deck.id)
    expect(cards).toHaveLength(1)
  })

  describe('seedDefaultDecks', () => {
    const words: Word[] = [
      {
        id: 'w-verb', german: 'gehen', english: 'to go', partOfSpeech: 'verb',
        exampleSentence: 'Ich gehe.', exampleTranslation: 'I go.',
        category: 'daily-life', level: 'B1', source: 'seed',
      },
      {
        id: 'w-noun', german: 'Haus', english: 'house', partOfSpeech: 'noun',
        exampleSentence: 'Das Haus.', exampleTranslation: 'The house.',
        category: 'daily-life', level: 'B1', source: 'seed',
      },
    ]
    const phrases: ColloquialPhrase[] = [
      {
        id: 'p-1', german: 'Na ja', literalTranslation: 'Well yes', meaning: 'Well',
        usageContext: 'Casual', exampleSentence: 'Na ja.', exampleTranslation: 'Well.',
        category: 'reactions', source: 'seed',
      },
    ]

    it('creates three decks split by verb/phrase/vocab and batch-persists', () => {
      const store = useFlashcardStore()
      store.seedDefaultDecks(words, phrases)
      const names = Array.from(store.decks.values()).map((d) => d.name)
      expect(names).toContain('Everyday Verbs')
      expect(names).toContain('Colloquial Phrases')
      expect(names).toContain('Essential Vocabulary')

      const verbDeck = Array.from(store.decks.values()).find((d) => d.name === 'Everyday Verbs')!
      const vocabDeck = Array.from(store.decks.values()).find((d) => d.name === 'Essential Vocabulary')!
      const verbCards = Array.from(store.cards.values()).filter((c) => c.deckId === verbDeck.id)
      const vocabCards = Array.from(store.cards.values()).filter((c) => c.deckId === vocabDeck.id)
      expect(verbCards).toHaveLength(1)
      expect(vocabCards).toHaveLength(1)

      // Batch persist call with the seeded array.
      const batchCall = mockedApiPersist.mock.calls.find((c) => c[0] === '/api/flashcards/batch')
      expect(batchCall).toBeDefined()
      // 1 verb + 1 phrase + 1 vocab card seeded.
      expect((batchCall![1] as unknown[])).toHaveLength(3)
      expect(store.seededVersion).toBe(2)
    })

    it('short-circuits on a second call (seededVersion guard)', () => {
      const store = useFlashcardStore()
      store.seedDefaultDecks(words, phrases)
      const deckCountAfterFirst = store.decks.size
      mockedApiPersist.mockClear()
      store.seedDefaultDecks(words, phrases)
      expect(store.decks.size).toBe(deckCountAfterFirst)
      expect(mockedApiPersist).not.toHaveBeenCalled()
    })

    it('re-seeds by deleting old seed decks when version is stale', () => {
      const store = useFlashcardStore()
      store.seedDefaultDecks(words, phrases)
      const firstVerbDeck = Array.from(store.decks.values()).find((d) => d.name === 'Everyday Verbs')!
      // Force a re-seed by resetting the version below SEED_VERSION.
      store.seededVersion = 0
      mockedApiDelete.mockClear()
      store.seedDefaultDecks(words, phrases)
      // Old seed deck removed; a fresh one created.
      expect(store.decks.has(firstVerbDeck.id)).toBe(false)
      expect(mockedApiDelete).toHaveBeenCalledWith(`/api/flashcards/decks/${firstVerbDeck.id}`)
      const verbDecks = Array.from(store.decks.values()).filter((d) => d.name === 'Everyday Verbs')
      expect(verbDecks).toHaveLength(1)
    })
  })
})
