import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import FlashcardFrenzyView from '@/views/FlashcardFrenzyView.vue'
import { useFlashcardStore } from '@/stores/flashcard'
import { useFrenzyStore } from '@/stores/frenzy'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

const push = vi.fn<(...args: any[]) => any>()
let routeQuery: Record<string, unknown> = {}
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ query: routeQuery }),
}))

function seedDecks(dueCount = 4) {
  const store = useFlashcardStore()
  const deck = store.createDeck({ name: 'Verbs' })
  const ids: string[] = []
  for (let i = 0; i < dueCount; i++) {
    const card = store.addCard({ front: `front-${i}`, back: `back-${i}`, deckId: deck.id })
    // due in the past (recognition mode: low repetition keeps it multiple choice)
    store.cards.get(card.id)!.dueDate = new Date(Date.now() - 86400000).toISOString()
    ids.push(card.id)
  }
  return { store, deck, ids }
}

async function mountView() {
  const wrapper = mount(FlashcardFrenzyView)
  await flushPromises()
  await wrapper.vm.$nextTick()
  return wrapper
}

describe('FlashcardFrenzyView', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z'))
    setActivePinia(createPinia())
    push.mockClear()
    routeQuery = {}
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows empty state when there are no decks', async () => {
    useFlashcardStore()
    const wrapper = await mountView()
    expect(wrapper.find('.empty-state').exists()).toBe(true)
    await wrapper.find('.empty-state .btn-start').trigger('click')
    expect(push).toHaveBeenCalledWith('/flashcards')
  })

  it('preselects decks with due cards on mount', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    expect(wrapper.find('.deck-select').exists()).toBe(true)
    const checkbox = wrapper.find('.deck-check-item input[type="checkbox"]')
    expect((checkbox.element as HTMLInputElement).checked).toBe(true)
    expect(wrapper.find('.due-badge').text()).toContain('3 due')
  })

  it('toggles a deck off and on via the checklist row', async () => {
    seedDecks(2)
    const wrapper = await mountView()
    const startBtn = wrapper.find('.btn-start')
    expect((startBtn.element as HTMLButtonElement).disabled).toBe(false)
    await wrapper.find('.deck-check-item').trigger('click')
    expect((wrapper.find('.btn-start').element as HTMLButtonElement).disabled).toBe(true)
    await wrapper.find('.deck-check-item').trigger('click')
    expect((wrapper.find('.btn-start').element as HTMLButtonElement).disabled).toBe(false)
  })

  it('opens the settings panel and updates timer/answerMode/direction/sessionSize', async () => {
    seedDecks(2)
    const wrapper = await mountView()
    const frenzy = useFrenzyStore()
    await wrapper.find('.btn-settings').trigger('click')
    expect(wrapper.find('.settings-panel').exists()).toBe(true)

    await wrapper.find('input[type="range"]').setValue('15')
    expect(frenzy.settings.timerDuration).toBe(15)

    const selects = wrapper.findAll('.settings-panel select')
    await selects[0].setValue('recall')
    expect(frenzy.settings.answerMode).toBe('recall')
    await selects[1].setValue('back-to-front')
    expect(frenzy.settings.direction).toBe('back-to-front')

    await wrapper.find('input[type="number"]').setValue('7')
    expect(frenzy.settings.sessionSize).toBe(7)
  })

  it('direction toggle buttons update store direction', async () => {
    seedDecks(2)
    const wrapper = await mountView()
    const frenzy = useFrenzyStore()
    const dirBtns = wrapper.findAll('.dir-btn')
    await dirBtns[1].trigger('click')
    expect(frenzy.settings.direction).toBe('back-to-front')
    await dirBtns[0].trigger('click')
    expect(frenzy.settings.direction).toBe('front-to-back')
  })

  it('start button is disabled when no due cards are selected', async () => {
    const store = useFlashcardStore()
    const deck = store.createDeck({ name: 'NoDue' })
    const card = store.addCard({ front: 'a', back: 'b', deckId: deck.id })
    store.cards.get(card.id)!.dueDate = new Date(Date.now() + 86400000 * 5).toISOString()
    const wrapper = await mountView()
    expect((wrapper.find('.btn-start').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('starting a frenzy enters the playing state and renders progress + card', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'FrenzyProgress' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'FrenzyCard' }).exists()).toBe(true)
  })

  it('answering shows feedback overlay then advances to the next card', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()

    const card = wrapper.findComponent({ name: 'FrenzyCard' })
    card.vm.$emit('answer', 'definitely-wrong')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.feedback-overlay').exists()).toBe(true)
    expect(wrapper.find('.feedback-overlay').classes()).toContain('incorrect')

    vi.advanceTimersByTime(1200)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.feedback-overlay').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'FrenzyCard' }).exists()).toBe(true)
  })

  it('timeout shows feedback then advances', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()

    wrapper.findComponent({ name: 'FrenzyCard' }).vm.$emit('timeout')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.feedback-overlay').exists()).toBe(true)

    vi.advanceTimersByTime(1200)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.feedback-overlay').exists()).toBe(false)
  })

  it('advances to results after the final card', async () => {
    seedDecks(1)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()

    wrapper.findComponent({ name: 'FrenzyCard' }).vm.$emit('answer', 'wrong')
    await wrapper.vm.$nextTick()
    vi.advanceTimersByTime(1200)
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'FrenzyResults' }).exists()).toBe(true)
  })

  it('End Session ends early and shows results', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.find('.btn-end').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'FrenzyResults' }).exists()).toBe(true)
  })

  it('results "done" navigates back to flashcards', async () => {
    seedDecks(3)
    const wrapper = await mountView()
    await wrapper.find('.btn-start').trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.find('.btn-end').trigger('click')
    await wrapper.vm.$nextTick()
    wrapper.findComponent({ name: 'FrenzyResults' }).vm.$emit('done')
    expect(push).toHaveBeenCalledWith('/flashcards')
  })

  it('back button on deck-select navigates to flashcards', async () => {
    seedDecks(2)
    const wrapper = await mountView()
    await wrapper.find('.btn-back').trigger('click')
    expect(push).toHaveBeenCalledWith('/flashcards')
  })

  it('route query deckIds preselects only the given decks', async () => {
    const { deck } = seedDecks(2)
    routeQuery = { deckIds: deck.id }
    const wrapper = await mountView()
    expect(wrapper.find('.deck-select').exists()).toBe(true)
    const checkbox = wrapper.find('.deck-check-item input[type="checkbox"]')
    expect((checkbox.element as HTMLInputElement).checked).toBe(true)
  })

  it('shows resume prompt when an active session exists, then resumes', async () => {
    const { deck } = seedDecks(3)
    const frenzy = useFrenzyStore()
    frenzy.startSession([deck.id])
    const wrapper = await mountView()
    expect(wrapper.find('.resume-prompt').exists()).toBe(true)
    expect(wrapper.text()).toContain('Session in Progress')
    await wrapper.find('.resume-prompt .btn-start').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'FrenzyCard' }).exists()).toBe(true)
  })

  it('resume prompt "Start New" abandons and restarts a fresh session', async () => {
    const { deck } = seedDecks(3)
    const frenzy = useFrenzyStore()
    frenzy.startSession([deck.id])
    const firstId = frenzy.activeSession!.id
    // deckIds in the query keep selectedDeckIds populated so the new session has cards
    routeQuery = { deckIds: deck.id }
    const wrapper = await mountView()
    expect(wrapper.find('.resume-prompt').exists()).toBe(true)
    vi.setSystemTime(new Date('2026-06-10T12:00:05Z')) // ensure a distinct session id
    await wrapper.find('.btn-secondary').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'FrenzyCard' }).exists()).toBe(true)
    expect(frenzy.activeSession!.id).not.toBe(firstId)
  })

  it('resume prompt shown when query deckIds present and active session exists', async () => {
    const { deck } = seedDecks(3)
    const frenzy = useFrenzyStore()
    frenzy.startSession([deck.id])
    routeQuery = { deckIds: deck.id }
    const wrapper = await mountView()
    expect(wrapper.find('.resume-prompt').exists()).toBe(true)
  })
})
