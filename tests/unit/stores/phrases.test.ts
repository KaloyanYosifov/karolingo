import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePhraseStore } from '@/stores/phrases'
import type { ColloquialPhrase } from '@/types'

const seedPhrases: ColloquialPhrase[] = [
  {
    id: 'p-001', german: 'Na ja', literalTranslation: 'Well yes',
    meaning: 'Well... / So-so', usageContext: 'Casual speech',
    exampleSentence: 'Na ja, das war gut.', exampleTranslation: 'Well, it was good.',
    category: 'reactions', source: 'seed',
  },
  {
    id: 'p-002', german: 'Alles klar', literalTranslation: 'Everything clear',
    meaning: 'Got it / All good', usageContext: 'Confirming agreement',
    exampleSentence: 'Alles klar, bis morgen.', exampleTranslation: "Got it, see you tomorrow.",
    category: 'reactions', source: 'seed',
  },
  {
    id: 'p-003', german: 'Hallo', literalTranslation: 'Hello',
    meaning: 'Greeting', usageContext: 'Standard greeting',
    exampleSentence: 'Hallo, wie geht es dir?', exampleTranslation: 'Hello, how are you?',
    category: 'greetings', source: 'seed',
  },
]

describe('Phrase Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads seed phrases', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    expect(store.phrases).toHaveLength(3)
  })

  it('filterByCategory returns correct subset', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    const reactions = store.filterByCategory('reactions')
    expect(reactions).toHaveLength(2)
    expect(reactions.every((p) => p.category === 'reactions')).toBe(true)
  })

  it('filterByCategory with "all" returns all phrases', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    expect(store.filterByCategory('all')).toHaveLength(3)
  })

  it('bookmarkPhrase toggles bookmark on', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    store.bookmarkPhrase('p-001')
    expect(store.bookmarks.has('p-001')).toBe(true)
  })

  it('bookmarkPhrase toggles bookmark off when already bookmarked', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    store.bookmarkPhrase('p-001')
    store.bookmarkPhrase('p-001')
    expect(store.bookmarks.has('p-001')).toBe(false)
  })

  it('getBookmarked returns only bookmarked phrases', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    store.bookmarkPhrase('p-001')
    store.bookmarkPhrase('p-003')
    const bookmarked = store.getBookmarked()
    expect(bookmarked).toHaveLength(2)
    expect(bookmarked.map((p) => p.id).sort()).toEqual(['p-001', 'p-003'])
  })
})
