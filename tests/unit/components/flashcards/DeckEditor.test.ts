import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import DeckEditor from '@/components/flashcards/DeckEditor.vue'
import { useFlashcardStore } from '@/stores/flashcard'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

describe('DeckEditor', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows New Deck heading and Create button in create mode', () => {
    useFlashcardStore()
    const wrapper = mount(DeckEditor)
    expect(wrapper.find('h2').text()).toBe('New Deck')
    expect(wrapper.find('.btn-save').text()).toContain('Create Deck')
  })

  it('does not create a deck when name is blank', async () => {
    const store = useFlashcardStore()
    const wrapper = mount(DeckEditor)
    await wrapper.find('.btn-save').trigger('click')
    expect(store.decks.size).toBe(0)
    expect(wrapper.emitted('saved')).toBeFalsy()
  })

  it('creating a deck calls the store and emits saved with new id', async () => {
    const store = useFlashcardStore()
    const wrapper = mount(DeckEditor)
    await wrapper.findAll('input.input')[0].setValue('My Deck')
    await wrapper.findAll('input.input')[1].setValue('Some description')
    await wrapper.find('.btn-save').trigger('click')
    expect(store.decks.size).toBe(1)
    const created = Array.from(store.decks.values())[0]
    expect(created.name).toBe('My Deck')
    expect(created.description).toBe('Some description')
    expect(wrapper.emitted('saved')![0]).toEqual([created.id])
  })

  it('emits close when the close button is clicked', async () => {
    useFlashcardStore()
    const wrapper = mount(DeckEditor)
    await wrapper.find('.btn-close').trigger('click')
    expect(wrapper.emitted('close')).toBeTruthy()
  })

  it('does not render Add Card section in create mode', () => {
    useFlashcardStore()
    const wrapper = mount(DeckEditor)
    expect(wrapper.find('.card-form').exists()).toBe(false)
  })

  it('edit mode shows existing deck values and Save Changes', () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Existing', description: 'desc' })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    expect(wrapper.find('h2').text()).toBe('Edit Deck')
    expect(wrapper.find('.btn-save').text()).toContain('Save Changes')
    expect((wrapper.findAll('input.input')[0].element as HTMLInputElement).value).toBe('Existing')
  })

  it('saving in edit mode updates the deck and emits saved', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Existing' })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    await wrapper.findAll('input.input')[0].setValue('Renamed')
    await wrapper.find('.btn-save').trigger('click')
    expect(store.decks.get(deck.id)!.name).toBe('Renamed')
    expect(wrapper.emitted('saved')![0]).toEqual([deck.id])
  })

  it('clears description to undefined when emptied in edit mode', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Existing', description: 'orig' })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    await wrapper.findAll('input.input')[1].setValue('')
    await wrapper.find('.btn-save').trigger('click')
    expect(store.decks.get(deck.id)!.description).toBeUndefined()
  })

  it('adds a card to the deck in edit mode', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Deck' })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    const cardInputs = wrapper.find('.card-form').findAll('input.input')
    await cardInputs[0].setValue('gehen')
    await cardInputs[1].setValue('to go')
    await wrapper.find('.btn-add-card').trigger('click')
    const cards = Array.from(store.cards.values()).filter((c) => c.deckId === deck.id)
    expect(cards).toHaveLength(1)
    expect(cards[0].front).toBe('gehen')
  })

  it('does not add a card when fields are blank', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Deck' })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    await wrapper.find('.btn-add-card').trigger('click')
    expect(Array.from(store.cards.values())).toHaveLength(0)
  })

  it('lists existing cards and deletes one', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'Deck' })
    const card = store.addCard({ front: 'gehen', back: 'to go', deckId: deck.id })
    const wrapper = mount(DeckEditor, { props: { deckId: deck.id } })
    expect(wrapper.findAll('.card-item')).toHaveLength(1)
    await wrapper.find('.btn-del-card').trigger('click')
    expect(store.cards.has(card.id)).toBe(false)
  })
})
