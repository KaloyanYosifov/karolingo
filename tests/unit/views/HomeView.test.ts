import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import { useExerciseStore } from '@/stores/exercise'
import { useFlashcardStore } from '@/stores/flashcard'
import { useSpeakingStore } from '@/stores/speaking'
import { voiceAvailable } from '@/services/capabilities'
import type { SessionSummary } from '@/types'

vi.mock('@/services/api')

const stub = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: HomeView },
      { path: '/exercises', component: stub },
      { path: '/chat', component: stub },
      { path: '/flashcards', component: stub },
      { path: '/phrases', component: stub },
      { path: '/import', component: stub },
      { path: '/speaking', component: stub },
    ],
  })
}

const summary = (overrides: Partial<SessionSummary> = {}): SessionSummary => ({
  total: 10,
  correct: 8,
  accuracy: 0.8,
  mistakes: [],
  completedAt: new Date().toISOString(),
  ...overrides,
})

describe('HomeView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows placeholders when there is no history', () => {
    const wrapper = mount(HomeView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.text()).toContain('Exercises')
    // accuracy renders as the em-dash placeholder
    expect(wrapper.text()).toContain('—')
  })

  it('aggregates completed totals and overall accuracy across sessions', () => {
    const exercise = useExerciseStore()
    exercise.sessionHistory = [summary({ total: 10, correct: 8 }), summary({ total: 6, correct: 3 })]
    const wrapper = mount(HomeView, { global: { plugins: [makeRouter()] } })
    // total completed = 16
    expect(wrapper.text()).toContain('16')
    // overall accuracy = round(11/16*100) = 69%
    expect(wrapper.text()).toContain('69%')
  })

  it('counts review items and due flashcards across decks', () => {
    const exercise = useExerciseStore()
    exercise.exerciseProgress.set('e1', {
      exerciseId: 'e1', exerciseType: 'sentence-build', attempts: 3,
      correctCount: 0, lastAttempted: new Date().toISOString(), needsReview: true,
    })

    const flashcard = useFlashcardStore()
    const deck = flashcard.createDeck({ name: 'Test deck' })
    flashcard.addCard({ front: 'a', back: 'b', deckId: deck.id }) // due immediately

    const wrapper = mount(HomeView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.text()).toContain('Needs Review')
    expect(wrapper.text()).toContain('Cards Due')
    // due card label changes when there are due cards
    expect(wrapper.text()).toContain('Review 1 Due Cards')
  })

  it('navigates to the exercises view on Start Practice', async () => {
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    await wrapper.find('.btn-primary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/exercises')
  })

  it('shows a Speaking entry with the due count and navigates to it', async () => {
    const speaking = useSpeakingStore()
    speaking.mastery.set('s-1', {
      itemId: 's-1',
      interval: 1,
      repetition: 1,
      efactor: 2.5,
      dueDate: new Date(Date.now() - 86_400_000).toISOString(),
      lastScore: 30,
    })
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    expect(wrapper.text()).toContain('Speaking · 1 due')
    const link = wrapper.findAll('.link-card').find((l) => l.text().includes('Speaking'))
    await link!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/speaking')
  })

  it('navigates via the quick-access links', async () => {
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    const chatLink = wrapper.findAll('.link-card').find((l) => l.text().includes('Chat'))
    await chatLink!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/chat')
  })

  it('hides the speaking card when voice is not available', async () => {
    voiceAvailable.value = false
    try {
      const router = makeRouter()
      router.push('/')
      await router.isReady()
      const wrapper = mount(HomeView, { global: { plugins: [router] } })
      expect(wrapper.findAll('.link-card').some((l) => l.text().includes('Speaking'))).toBe(false)
    } finally {
      voiceAvailable.value = true
    }
  })
})
