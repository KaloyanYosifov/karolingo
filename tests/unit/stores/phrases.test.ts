import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { apiPersist } from '@/services/api'
import { usePhraseStore } from '@/stores/phrases'
import type { ColloquialPhrase } from '@/types'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

const mockedApiPersist = vi.mocked(apiPersist)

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
    vi.clearAllMocks()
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

  it('bookmarkPhrase persists the toggle on every call', () => {
    const store = usePhraseStore()
    store.loadPhrases(seedPhrases)
    mockedApiPersist.mockClear()
    store.bookmarkPhrase('p-001')
    store.bookmarkPhrase('p-001')
    expect(mockedApiPersist).toHaveBeenCalledTimes(2)
    expect(mockedApiPersist).toHaveBeenCalledWith('/api/phrases/p-001/bookmark', {})
  })

  it('addPhrase appends a new phrase', () => {
    const store = usePhraseStore()
    store.loadPhrases([...seedPhrases])
    store.addPhrase({
      id: 'p-099', german: 'Tschüss', literalTranslation: 'Bye', meaning: 'Goodbye',
      usageContext: 'Casual', exampleSentence: 'Tschüss!', exampleTranslation: 'Bye!',
      category: 'greetings', source: 'seed',
    })
    expect(store.phrases).toHaveLength(4)
  })

  it('addPhrase dedupes by id', () => {
    const store = usePhraseStore()
    store.loadPhrases([...seedPhrases])
    store.addPhrase(seedPhrases[0])
    expect(store.phrases).toHaveLength(3)
  })
})
