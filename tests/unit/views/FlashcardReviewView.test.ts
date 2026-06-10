import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import FlashcardReviewView from '@/views/FlashcardReviewView.vue'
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
  useRoute: () => ({ params: { deckId: 'd-001' } }),
}))

function seedDeck(id = 'd-001', dueCards = 2) {
  const store = useFlashcardStore()
  const deck = store.createDeck({ name: 'Verbs' })
  // force the deck id to match the route param
  store.decks.delete(deck.id)
  deck.id = id
  store.decks.set(id, deck)
  const ids: string[] = []
  for (let i = 0; i < dueCards; i++) {
    const card = store.addCard({ front: `front-${i}`, back: `back-${i}`, deckId: id })
    store.cards.get(card.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
    ids.push(card.id)
  }
  return { store, ids }
}

async function mountView() {
  const wrapper = mount(FlashcardReviewView)
  // dueCards are loaded inside onMounted, so let the reactive update flush.
  await flushPromises()
  await wrapper.vm.$nextTick()
  return wrapper
}

describe('FlashcardReviewView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    push.mockClear()
  })

  it('loads due cards and renders the first card with deck name', async () => {
    seedDeck('d-001', 2)
    const wrapper = await mountView()
    expect(wrapper.findComponent({ name: 'FlashcardView' }).exists()).toBe(true)
    expect(wrapper.find('.deck-label').text()).toBe('Verbs')
    expect(wrapper.find('.progress-text').text()).toBe('1 / 2')
  })

  it('shows completion screen when there are no due cards', async () => {
    seedDeck('d-001', 0)
    const wrapper = await mountView()
    expect(wrapper.find('.completion-screen').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'FlashcardView' }).exists()).toBe(false)
  })

  it('reviewing a card calls store.reviewCard and advances', async () => {
    const { store } = seedDeck('d-001', 2)
    const spy = vi.spyOn(store, 'reviewCard')
    const wrapper = await mountView()
    wrapper.findComponent({ name: 'FlashcardView' }).vm.$emit('review', 4)
    await wrapper.vm.$nextTick()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.progress-text').text()).toBe('2 / 2')
  })

  it('completes the session after the last card', async () => {
    seedDeck('d-001', 1)
    const wrapper = await mountView()
    wrapper.findComponent({ name: 'FlashcardView' }).vm.$emit('review', 0)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.completion-screen').exists()).toBe(true)
    expect(wrapper.text()).toContain('Reviewed 1 cards')
  })

  it('counts correct reviews (quality >= 3) in the summary', async () => {
    seedDeck('d-001', 2)
    const wrapper = await mountView()
    wrapper.findComponent({ name: 'FlashcardView' }).vm.$emit('review', 4) // correct
    await wrapper.vm.$nextTick()
    wrapper.findComponent({ name: 'FlashcardView' }).vm.$emit('review', 0) // wrong, last card
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Reviewed 2 cards')
    expect(wrapper.text()).toContain('1 correct')
  })

  it('completion Back-to-Decks button navigates', async () => {
    seedDeck('d-001', 0)
    const wrapper = await mountView()
    await wrapper.find('.btn-primary').trigger('click')
    expect(push).toHaveBeenCalledWith('/flashcards')
  })

  it('exit button navigates back to decks', async () => {
    seedDeck('d-001', 1)
    const wrapper = await mountView()
    await wrapper.find('.btn-exit').trigger('click')
    expect(push).toHaveBeenCalledWith('/flashcards')
  })
})
