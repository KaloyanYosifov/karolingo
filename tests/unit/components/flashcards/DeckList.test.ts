import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import DeckList from '@/components/flashcards/DeckList.vue'
import { useFlashcardStore } from '@/stores/flashcard'
import { voiceAvailable } from '@/services/capabilities'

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

function seedDue() {
  const store = useFlashcardStore()
  const deck = store.createDeck({ name: 'Verbs', description: 'common verbs' })
  const card = store.addCard({ front: 'gehen', back: 'to go', deckId: deck.id })
  store.cards.get(card.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
  return { store, deck }
}

describe('DeckList', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    push.mockClear()
  })

  it('renders empty state when no decks', () => {
    useFlashcardStore()
    const wrapper = mount(DeckList)
    expect(wrapper.find('.empty-state').exists()).toBe(true)
  })

  it('renders decks with name, description and due badge', () => {
    seedDue()
    const wrapper = mount(DeckList)
    expect(wrapper.text()).toContain('Verbs')
    expect(wrapper.text()).toContain('common verbs')
    expect(wrapper.find('[data-testid="due-badge"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="due-badge"]').text()).toContain('1 due')
  })

  it('emits create when New Deck clicked', async () => {
    useFlashcardStore()
    const wrapper = mount(DeckList)
    await wrapper.find('.btn-create').trigger('click')
    expect(wrapper.emitted('create')).toBeTruthy()
  })

  it('emits open with deck id when a deck card is clicked', async () => {
    const { deck } = seedDue()
    const wrapper = mount(DeckList)
    await wrapper.find('.deck-card').trigger('click')
    expect(wrapper.emitted('open')![0]).toEqual([deck.id])
  })

  it('emits delete with deck id', async () => {
    const { deck } = seedDue()
    const wrapper = mount(DeckList)
    await wrapper.find('.btn-delete').trigger('click')
    expect(wrapper.emitted('delete')![0]).toEqual([deck.id])
  })

  it('Frenzy button routes to frenzy with deck id', async () => {
    const { deck } = seedDue()
    const wrapper = mount(DeckList)
    await wrapper.find('.btn-frenzy').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'flashcard-frenzy', query: { deckIds: deck.id } })
  })

  it('Frenzy button disabled when no due cards', () => {
    const store = useFlashcardStore()
    store.createDeck({ name: 'Empty' })
    const wrapper = mount(DeckList)
    expect((wrapper.find('.btn-frenzy').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('D1/D3: Speak button enabled with due cards and routes to flashcard-speak', async () => {
    const { deck } = seedDue()
    const wrapper = mount(DeckList)
    const speak = wrapper.find('.btn-speak')
    expect((speak.element as HTMLButtonElement).disabled).toBe(false)
    await speak.trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'flashcard-speak', params: { deckId: deck.id } })
  })

  it('D2: Speak button disabled when no due cards', () => {
    const store = useFlashcardStore()
    store.createDeck({ name: 'Empty' })
    const wrapper = mount(DeckList)
    expect((wrapper.find('.btn-speak').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('hides the Speak button when voice is not available', () => {
    seedDue()
    voiceAvailable.value = false
    try {
      const wrapper = mount(DeckList)
      expect(wrapper.find('.btn-speak').exists()).toBe(false)
      expect(wrapper.find('.btn-frenzy').exists()).toBe(true)
    } finally {
      voiceAvailable.value = true
    }
  })
})
