import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSpeakingStore } from '@/stores/speaking'
import { mapSetSerializer } from '@/stores/persistSerializer'
import type { Sentence, ColloquialPhrase, PronunciationResult, PronunciationMastery } from '@/types'

function sentence(id: string, german: string): Sentence {
  return {
    id,
    english: `en-${id}`,
    german,
    words: [],
    distractors: [],
    category: 'general',
    difficulty: 1,
    source: 'seed',
  }
}

function phrase(id: string, german: string): ColloquialPhrase {
  return {
    id,
    german,
    literalTranslation: '',
    meaning: `meaning-${id}`,
    usageContext: '',
    exampleSentence: '',
    exampleTranslation: '',
    category: 'reactions',
    source: 'seed',
  }
}

function result(itemId: string, overall: number, quality: number): PronunciationResult {
  return {
    itemId,
    target: 'x',
    transcript: 'x',
    perWord: [],
    intelligibility: overall / 100,
    clarity: overall / 100,
    overall,
    quality,
    troubleWords: [],
    attemptedAt: new Date().toISOString(),
  }
}

function mastery(itemId: string, over: Partial<PronunciationMastery> = {}): PronunciationMastery {
  return {
    itemId,
    interval: 6,
    repetition: 2,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    lastScore: 50,
    ...over,
  }
}

const past = () => new Date(Date.now() - 86_400_000).toISOString()
const future = () => new Date(Date.now() + 7 * 86_400_000).toISOString()

describe('speaking store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('builds items from sentences and phrases with namespaced ids', () => {
    const store = useSpeakingStore()
    const items = store.buildItems([sentence('1', 'Ich gehe')], [phrase('9', 'Na klar')])
    expect(items).toEqual([
      { id: 's-1', german: 'Ich gehe', english: 'en-1', source: 'sentence' },
      { id: 'p-9', german: 'Na klar', english: 'meaning-9', source: 'phrase' },
    ])
  })

  it('starts a session capped to the requested size', () => {
    const store = useSpeakingStore()
    const sents = [sentence('1', 'a'), sentence('2', 'b'), sentence('3', 'c')]
    store.startSession(sents, [], 2)
    expect(store.session?.items).toHaveLength(2)
    expect(store.session?.status).toBe('active')
  })

  it('prioritizes due (low-score) items ahead of new and well-known ones', () => {
    const store = useSpeakingStore()
    store.mastery.set('s-due', mastery('s-due', { dueDate: past(), lastScore: 20 }))
    store.mastery.set('s-known', mastery('s-known', { dueDate: future(), lastScore: 95 }))
    const pool = [
      { id: 's-known', german: 'k', source: 'sentence' as const },
      { id: 's-new', german: 'n', source: 'sentence' as const },
      { id: 's-due', german: 'd', source: 'sentence' as const },
    ]
    const order = store.selectItems(pool, 3).map((i) => i.id)
    expect(order[0]).toBe('s-due')
    expect(order[2]).toBe('s-known')
  })

  it('schedules a poorly-read line sooner than a well-read one', () => {
    const store = useSpeakingStore()
    store.startSession([sentence('1', 'a')], [])
    store.mastery.set('s-bad', mastery('s-bad'))
    store.mastery.set('s-good', mastery('s-good'))

    store.recordResult(result('s-bad', 10, 1))
    store.recordResult(result('s-good', 95, 5))

    const bad = new Date(store.mastery.get('s-bad')!.dueDate).getTime()
    const good = new Date(store.mastery.get('s-good')!.dueDate).getTime()
    expect(bad).toBeLessThan(good)
    expect(store.mastery.get('s-bad')!.lastScore).toBe(10)
    expect(store.session?.results).toHaveLength(2)
  })

  it('counts only due mastery records', () => {
    const store = useSpeakingStore()
    store.mastery.set('a', mastery('a', { dueDate: past() }))
    store.mastery.set('b', mastery('b', { dueDate: future() }))
    expect(store.dueCount).toBe(1)
  })

  it('completes the session after the last item', () => {
    const store = useSpeakingStore()
    store.startSession([sentence('1', 'a')], [])
    expect(store.isComplete).toBe(false)
    store.next()
    expect(store.isComplete).toBe(true)
    expect(store.session?.status).toBe('completed')
  })

  it('round-trips the mastery map through the persistence serializer', () => {
    const store = useSpeakingStore()
    store.mastery.set('s-1', mastery('s-1', { lastScore: 73 }))
    const restored = mapSetSerializer.deserialize(
      mapSetSerializer.serialize({ mastery: store.mastery }),
    ) as { mastery: Map<string, PronunciationMastery> }
    expect(restored.mastery).toBeInstanceOf(Map)
    expect(restored.mastery.get('s-1')?.lastScore).toBe(73)
  })
})
