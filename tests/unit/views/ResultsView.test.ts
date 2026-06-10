import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ResultsView from '@/views/ResultsView.vue'
import { useExerciseStore } from '@/stores/exercise'
import type { SessionSummary } from '@/types'

vi.mock('@/services/api')
vi.mock('@/services/llm', () => ({
  chatCompletion: vi.fn<(...args: any[]) => any>(async function* () {
    yield 'hi'
  }),
}))

const stub = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/exercises', component: stub },
      { path: '/exercises/results', component: ResultsView },
    ],
  })
}

describe('ResultsView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows the no-session state when there is no history', async () => {
    const router = makeRouter()
    router.push('/exercises/results')
    await router.isReady()
    const wrapper = mount(ResultsView, { global: { plugins: [router] } })
    expect(wrapper.find('.no-session').exists()).toBe(true)
    await wrapper.find('.no-session .btn-primary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('renders the summary with mistakes and a good score', async () => {
    const exercise = useExerciseStore()
    const summary: SessionSummary = {
      total: 5,
      correct: 4,
      accuracy: 0.8,
      mistakes: [
        {
          exerciseId: 'e1',
          exerciseType: 'sentence-build',
          correct: false,
          userAnswer: 'falsch',
          correctAnswer: 'richtig',
        },
      ],
      completedAt: new Date().toISOString(),
    }
    exercise.sessionHistory = [summary]

    const wrapper = mount(ResultsView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.text()).toContain('80%')
    expect(wrapper.find('.score-circle.good').exists()).toBe(true)
    expect(wrapper.text()).toContain('Review Mistakes')
    expect(wrapper.text()).toContain('falsch')
    expect(wrapper.text()).toContain('richtig')
    // stats: correct=4, wrong=1, total=5
    expect(wrapper.text()).toContain('Correct')
    expect(wrapper.text()).toContain('Wrong')
  })

  it('shows the perfect message and no chat panel when there are no mistakes', () => {
    const exercise = useExerciseStore()
    exercise.sessionHistory = [
      {
        total: 3,
        correct: 3,
        accuracy: 1,
        mistakes: [],
        completedAt: new Date().toISOString(),
      },
    ]
    const wrapper = mount(ResultsView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.find('.perfect-message').exists()).toBe(true)
    expect(wrapper.find('.score-circle.good').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'ExerciseChatPanel' }).exists()).toBe(false)
  })

  it('uses the needs-work styling for a low score', () => {
    const exercise = useExerciseStore()
    exercise.sessionHistory = [
      {
        total: 5,
        correct: 1,
        accuracy: 0.2,
        mistakes: [
          { exerciseId: 'e1', exerciseType: 'reverse', correct: false, userAnswer: '', correctAnswer: 'x' },
        ],
        completedAt: new Date().toISOString(),
      },
    ]
    const wrapper = mount(ResultsView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.find('.score-circle.needs-work').exists()).toBe(true)
    // empty user answer renders the placeholder
    expect(wrapper.text()).toContain('(empty)')
  })

  it('navigates on the review and new-session actions', async () => {
    const exercise = useExerciseStore()
    exercise.sessionHistory = [
      {
        total: 2,
        correct: 1,
        accuracy: 0.5,
        mistakes: [
          { exerciseId: 'e1', exerciseType: 'sentence-build', correct: false, userAnswer: 'a', correctAnswer: 'b' },
        ],
        completedAt: new Date().toISOString(),
      },
    ]
    const router = makeRouter()
    router.push('/exercises/results')
    await router.isReady()
    const wrapper = mount(ResultsView, { global: { plugins: [router] } })

    await wrapper.find('.btn-secondary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/exercises')

    await wrapper.find('.actions .btn-primary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })
})
