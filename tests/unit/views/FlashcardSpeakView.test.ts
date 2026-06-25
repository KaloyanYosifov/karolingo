import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import FlashcardSpeakView from '@/views/FlashcardSpeakView.vue'
import SpeakingCard from '@/components/speaking/SpeakingCard.vue'
import PronunciationFeedback from '@/components/speaking/PronunciationFeedback.vue'
import SpeakingResults from '@/components/speaking/SpeakingResults.vue'
import { useFlashcardStore } from '@/stores/flashcard'
import type { PronunciationResult } from '@/types'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn(() => Promise.resolve({})),
  apiPost: vi.fn(() => Promise.resolve({})),
  apiPut: vi.fn(() => Promise.resolve({})),
  apiDelete: vi.fn(() => Promise.resolve({})),
  apiPersist: vi.fn(),
  apiTranscribe: vi.fn(() => Promise.resolve('')),
  apiPronounce: vi.fn(),
}))

// Stub the attempt composable so the view can be tested deterministically.
let scoreImpl: (target: string, blob: Blob, itemId?: string) => Promise<void>
const scoreSpy = vi.fn((...args: [string, Blob, string?]) => scoreImpl(...args))
const resetSpy = vi.fn()
const attempt = {
  processing: ref(false),
  errorMsg: ref(''),
  result: ref<PronunciationResult | null>(null),
  tip: ref(''),
  score: scoreSpy,
  reset: resetSpy,
}
vi.mock('@/composables/usePronunciationAttempt', () => ({
  usePronunciationAttempt: () => attempt,
}))

function makeResult(itemId: string, quality: number): PronunciationResult {
  return {
    itemId,
    target: 'x',
    transcript: 'x',
    perWord: [],
    intelligibility: 1,
    clarity: 1,
    overall: quality * 20,
    quality,
    troubleWords: [],
    attemptedAt: '2026-06-25T00:00:00.000Z',
  }
}

function makeRouter() {
  const stub = { template: '<div />' }
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/flashcards', component: stub },
      { path: '/flashcards/:deckId/speak', name: 'flashcard-speak', component: FlashcardSpeakView },
    ],
  })
}

async function seedAndMount(cards: { front: string; back: string; dueOffsetDays: number; efactor?: number }[]) {
  const store = useFlashcardStore()
  const deck = store.createDeck({ name: 'Verbs' })
  for (const c of cards) {
    const card = store.addCard({ front: c.front, back: c.back, deckId: deck.id })
    const stored = store.cards.get(card.id)!
    stored.dueDate = new Date(Date.now() - c.dueOffsetDays * 86400000).toISOString()
    if (c.efactor !== undefined) stored.efactor = c.efactor
  }
  const router = makeRouter()
  router.push(`/flashcards/${deck.id}/speak`)
  await router.isReady()
  const wrapper = mount(FlashcardSpeakView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, store, deck, router }
}

describe('FlashcardSpeakView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    scoreSpy.mockClear()
    attempt.result.value = null
    attempt.tip.value = ''
    attempt.errorMsg.value = ''
    attempt.processing.value = false
    // Emulate the real composable: reset() clears result/tip/errorMsg.
    resetSpy.mockReset()
    resetSpy.mockImplementation(() => {
      attempt.result.value = null
      attempt.tip.value = ''
      attempt.errorMsg.value = ''
    })
    scoreImpl = async () => {}
  })

  it('C1: builds the due queue ordered overdue-desc then efactor-asc, shows first card in recall', async () => {
    const { wrapper } = await seedAndMount([
      { front: 'gehen', back: 'to go', dueOffsetDays: 1, efactor: 2.5 },
      { front: 'sein', back: 'to be', dueOffsetDays: 5, efactor: 2.5 },
      { front: 'haben', back: 'to have', dueOffsetDays: 5, efactor: 1.8 },
    ])
    const card = wrapper.findComponent(SpeakingCard)
    expect(card.exists()).toBe(true)
    expect(card.props('mode')).toBe('recall')
    // Most overdue (5 days). Tie broken by lower efactor → "haben" first.
    expect(card.props('item').german).toBe('haben')
    expect(wrapper.text()).toContain('1 / 3')
  })

  it('C2: recording calls score(card.front, blob, card.id)', async () => {
    const { wrapper, store, deck } = await seedAndMount([
      { front: 'gehen', back: 'to go', dueOffsetDays: 1 },
    ])
    const due = store.getDueCards(deck.id)
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    expect(scoreSpy).toHaveBeenCalledOnce()
    expect(scoreSpy.mock.calls[0]![0]).toBe('gehen')
    expect(scoreSpy.mock.calls[0]![2]).toBe(due[0]!.id)
  })

  it('C3: when result is set, shows feedback', async () => {
    const { wrapper } = await seedAndMount([{ front: 'gehen', back: 'to go', dueOffsetDays: 1 }])
    scoreImpl = async () => {
      attempt.result.value = makeResult('id', 5)
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    expect(wrapper.findComponent(PronunciationFeedback).exists()).toBe(true)
  })

  it('C4: Next grades the card via reviewCard and advances', async () => {
    const { wrapper, store } = await seedAndMount([
      { front: 'gehen', back: 'to go', dueOffsetDays: 1 },
      { front: 'sein', back: 'to be', dueOffsetDays: 1 },
    ])
    const reviewSpy = vi.spyOn(store, 'reviewCard')
    const firstId = store.getDueCards(store.decks.keys().next().value!)[0]!.id
    scoreImpl = async () => {
      attempt.result.value = makeResult(firstId, 4)
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    wrapper.findComponent(PronunciationFeedback).vm.$emit('next')
    await flushPromises()
    expect(reviewSpy).toHaveBeenCalledOnce()
    expect(reviewSpy.mock.calls[0]![1]).toBe(4)
    expect(wrapper.text()).toContain('2 / 2')
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(true)
  })

  it('C5: Try again does not call reviewCard and re-shows the card', async () => {
    const { wrapper, store } = await seedAndMount([{ front: 'gehen', back: 'to go', dueOffsetDays: 1 }])
    const reviewSpy = vi.spyOn(store, 'reviewCard')
    scoreImpl = async () => {
      attempt.result.value = makeResult('id', 1)
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    wrapper.findComponent(PronunciationFeedback).vm.$emit('retry')
    await flushPromises()
    expect(reviewSpy).not.toHaveBeenCalled()
    expect(resetSpy).toHaveBeenCalled()
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(true)
  })

  it('C6: after the last card, shows the results summary', async () => {
    const { wrapper, store } = await seedAndMount([{ front: 'gehen', back: 'to go', dueOffsetDays: 1 }])
    const firstId = store.getDueCards(store.decks.keys().next().value!)[0]!.id
    scoreImpl = async () => {
      attempt.result.value = makeResult(firstId, 5)
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    wrapper.findComponent(PronunciationFeedback).vm.$emit('next')
    await flushPromises()
    expect(wrapper.findComponent(SpeakingResults).exists()).toBe(true)
  })

  it('C7: deck with no due cards shows the empty screen and never grades', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Future' })
    const card = store.addCard({ front: 'x', back: 'y', deckId: deck.id })
    store.cards.get(card.id)!.dueDate = new Date(Date.now() + 7 * 86400000).toISOString()
    const reviewSpy = vi.spyOn(store, 'reviewCard')
    const router = makeRouter()
    router.push(`/flashcards/${deck.id}/speak`)
    await router.isReady()
    const wrapper = mount(FlashcardSpeakView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.empty').exists()).toBe(true)
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(false)
    expect(reviewSpy).not.toHaveBeenCalled()
  })

  it('C9: multi-line phrase back shows only the first line as the prompt', async () => {
    const { wrapper } = await seedAndMount([
      { front: 'Na?', back: 'Hi, how are you?\n\n"Na, alles gut?"\nWell, all good?', dueOffsetDays: 1 },
    ])
    expect(wrapper.findComponent(SpeakingCard).props('item').english).toBe('Hi, how are you?')
  })

  it('C8: Exit navigates back to the deck list', async () => {
    const { wrapper, router } = await seedAndMount([{ front: 'gehen', back: 'to go', dueOffsetDays: 1 }])
    const pushSpy = vi.spyOn(router, 'push')
    await wrapper.find('.btn-exit').trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/flashcards')
  })

  it('T013 [US2]: forwards a result containing an accepted variant to the feedback', async () => {
    const { wrapper } = await seedAndMount([{ front: 'Besprechung', back: 'meeting', dueOffsetDays: 1 }])
    const r = makeResult('id', 4)
    r.perWord = [{ target: 'Besprechung', status: 'variant', spoken: 'Meeting', probability: 0.9 }]
    scoreImpl = async () => {
      attempt.result.value = r
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    const fb = wrapper.findComponent(PronunciationFeedback)
    expect(fb.exists()).toBe(true)
    expect(fb.props('result').perWord[0].status).toBe('variant')
  })

  it('T016 [US3]: forwards the coaching tip to the feedback', async () => {
    const { wrapper } = await seedAndMount([{ front: 'gehen', back: 'to go', dueOffsetDays: 1 }])
    scoreImpl = async () => {
      attempt.result.value = makeResult('id', 2)
      attempt.tip.value = 'Practice the German ü sound.'
    }
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    expect(wrapper.findComponent(PronunciationFeedback).props('tip')).toBe('Practice the German ü sound.')
  })
})
