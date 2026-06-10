import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import FlashcardsView from '@/views/FlashcardsView.vue'
import { useFlashcardStore } from '@/stores/flashcard'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

const push = vi.fn<(...args: any[]) => any>()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

describe('FlashcardsView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockClear()
  })

  it('seeds default decks on mount', () => {
    const store = useFlashcardStore()
    const spy = vi.spyOn(store, 'seedDefaultDecks')
    mount(FlashcardsView)
    expect(spy).toHaveBeenCalledTimes(1)
    // seeded decks should now exist
    expect(store.decks.size).toBeGreaterThan(0)
  })

  it('shows total due count summary when cards are due', async () => {
    useFlashcardStore()
    const wrapper = mount(FlashcardsView)
    await wrapper.vm.$nextTick() // seeded cards (dueDate = now) become due after onMounted
    expect(wrapper.find('.due-summary').exists()).toBe(true)
    expect(wrapper.find('.due-count').text()).not.toBe('0')
  })

  it('Frenzy All button disabled when nothing due', () => {
    const store = useFlashcardStore()
    // bump seededVersion so seeding is a no-op -> no decks/cards
    store.seededVersion = 99
    const wrapper = mount(FlashcardsView)
    const btn = wrapper.find('.btn-frenzy-all')
    expect((btn.element as HTMLButtonElement).disabled).toBe(true)
  })

  it('Frenzy All routes to frenzy view', async () => {
    useFlashcardStore()
    const wrapper = mount(FlashcardsView)
    await wrapper.vm.$nextTick() // let onMounted seeding flush so the button enables
    await wrapper.find('.btn-frenzy-all').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'flashcard-frenzy' })
  })

  it('opening a deck navigates to its review route', async () => {
    const store = useFlashcardStore()
    store.seededVersion = 99
    const deck = store.createDeck({ name: 'Manual' })
    const wrapper = mount(FlashcardsView)
    wrapper.findComponent({ name: 'DeckList' }).vm.$emit('open', deck.id)
    await wrapper.vm.$nextTick()
    expect(push).toHaveBeenCalledWith(`/flashcards/${deck.id}`)
  })

  it('create opens the editor panel', async () => {
    const store = useFlashcardStore()
    store.seededVersion = 99
    const wrapper = mount(FlashcardsView)
    wrapper.findComponent({ name: 'DeckList' }).vm.$emit('create')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'DeckEditor' }).exists()).toBe(true)
  })

  it('saved deck closes editor and navigates', async () => {
    const store = useFlashcardStore()
    store.seededVersion = 99
    const wrapper = mount(FlashcardsView)
    wrapper.findComponent({ name: 'DeckList' }).vm.$emit('create')
    await wrapper.vm.$nextTick()
    wrapper.findComponent({ name: 'DeckEditor' }).vm.$emit('saved', 'deck-xyz')
    await wrapper.vm.$nextTick()
    expect(push).toHaveBeenCalledWith('/flashcards/deck-xyz')
    expect(wrapper.findComponent({ name: 'DeckEditor' }).exists()).toBe(false)
  })

  it('closing the editor returns to the deck list', async () => {
    const store = useFlashcardStore()
    store.seededVersion = 99
    const wrapper = mount(FlashcardsView)
    wrapper.findComponent({ name: 'DeckList' }).vm.$emit('create')
    await wrapper.vm.$nextTick()
    wrapper.findComponent({ name: 'DeckEditor' }).vm.$emit('close')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'DeckEditor' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'DeckList' }).exists()).toBe(true)
  })

  it('delete event removes the deck from the store', async () => {
    const store = useFlashcardStore()
    store.seededVersion = 99
    const deck = store.createDeck({ name: 'ToDelete' })
    const wrapper = mount(FlashcardsView)
    wrapper.findComponent({ name: 'DeckList' }).vm.$emit('delete', deck.id)
    await wrapper.vm.$nextTick()
    expect(store.decks.has(deck.id)).toBe(false)
  })
})
