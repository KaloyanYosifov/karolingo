import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ExerciseView from '@/views/ExerciseView.vue'
import { useExerciseStore } from '@/stores/exercise'
import type { ExerciseItem } from '@/services/exerciseEngine'
import type { Sentence } from '@/types'

vi.mock('@/services/api')
vi.mock('@/services/llm', () => ({
  chatCompletion: vi.fn<(...args: any[]) => any>(async function* () {
    yield 'tip'
  }),
}))

const stub = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/exercises', component: ExerciseView },
      { path: '/exercises/results', component: stub },
    ],
  })
}

const sentence: Sentence = {
  id: 's-1', english: 'I go to the cinema.', german: 'Ich gehe ins Kino.',
  words: ['w-1'], distractors: [], category: 'daily-life', difficulty: 2, source: 'seed',
}

function item(type: ExerciseItem['type'], id = 's-1'): ExerciseItem {
  return { id, type, sentence: { ...sentence, id }, words: [] }
}

async function mountWith(session: ExerciseItem[]) {
  const router = makeRouter()
  router.push('/exercises')
  await router.isReady()
  const store = useExerciseStore()
  store.currentSession = session
  const wrapper = mount(ExerciseView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router, store }
}

describe('ExerciseView — additional branches', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the sentence-build type badge', async () => {
    const { wrapper } = await mountWith([item('sentence-build')])
    expect(wrapper.find('.exercise-type-badge').text()).toBe('Sentence Building')
    expect(wrapper.findComponent({ name: 'SentenceBuilder' }).exists()).toBe(true)
  })

  it('renders the reverse type with a SentenceBuilder in reverse mode', async () => {
    const { wrapper } = await mountWith([item('reverse')])
    expect(wrapper.find('.exercise-type-badge').text()).toBe('Reverse Translation')
    const sb = wrapper.findComponent({ name: 'SentenceBuilder' })
    expect(sb.exists()).toBe(true)
    expect(sb.props('reverse')).toBe(true)
  })

  it('renders the match type with a WordMatcher', async () => {
    const { wrapper } = await mountWith([item('match')])
    expect(wrapper.find('.exercise-type-badge').text()).toBe('Word Matching')
    expect(wrapper.findComponent({ name: 'WordMatcher' }).exists()).toBe(true)
  })

  it('renders an unknown type via the fallback SentenceBuilder', async () => {
    const { wrapper } = await mountWith([item('mystery' as ExerciseItem['type'])])
    // unknown badge falls back to the raw type string
    expect(wrapper.find('.exercise-type-badge').text()).toBe('mystery')
    expect(wrapper.findComponent({ name: 'SentenceBuilder' }).exists()).toBe(true)
  })

  it('shows the chat panel after a wrong sentence-build answer', async () => {
    const { wrapper } = await mountWith([item('sentence-build')])
    const sb = wrapper.findComponent({ name: 'SentenceBuilder' })
    sb.vm.$emit('result', { exerciseId: 's-1', correct: false, userAnswer: 'falsch' })
    await flushPromises()

    const panel = wrapper.findComponent({ name: 'ExerciseChatPanel' })
    expect(panel.exists()).toBe(true)
    expect(panel.props('correctAnswer')).toBe('Ich gehe ins Kino.')
    expect(panel.props('userAnswer')).toBe('falsch')
    expect(panel.props('exercisePrompt')).toContain('Build the German sentence')
  })

  it('uses the reverse prompt wording on a wrong reverse answer', async () => {
    const { wrapper } = await mountWith([item('reverse')])
    const sb = wrapper.findComponent({ name: 'SentenceBuilder' })
    sb.vm.$emit('result', { exerciseId: 's-1', correct: false, userAnswer: 'wrong' })
    await flushPromises()
    const panel = wrapper.findComponent({ name: 'ExerciseChatPanel' })
    expect(panel.props('exercisePrompt')).toContain('Translate to English')
    expect(panel.props('correctAnswer')).toBe('I go to the cinema.')
  })

  it('enables the Next button after a match result and does not open a chat panel on success', async () => {
    const { wrapper } = await mountWith([item('match'), item('sentence-build', 's-2')])
    const matcher = wrapper.findComponent({ name: 'WordMatcher' })
    matcher.vm.$emit('result', { correct: 3, total: 3, accuracy: 1 })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'ExerciseChatPanel' }).exists()).toBe(false)
    const nextBtn = wrapper.find('.btn-next')
    expect((nextBtn.element as HTMLButtonElement).disabled).toBe(false)
  })

  it('advances to the next exercise on Enter once submitted', async () => {
    const { wrapper } = await mountWith([item('sentence-build', 's-1'), item('sentence-build', 's-2')])
    const sb = wrapper.findComponent({ name: 'SentenceBuilder' })
    sb.vm.$emit('result', { exerciseId: 's-1', correct: true, userAnswer: 'Ich gehe ins Kino.' })
    await flushPromises()

    expect(wrapper.find('.progress-text').text()).toBe('1 / 2')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    await flushPromises()
    expect(wrapper.find('.progress-text').text()).toBe('2 / 2')
  })

  it('does not advance on Enter when not submitted', async () => {
    const { wrapper } = await mountWith([item('sentence-build', 's-1'), item('sentence-build', 's-2')])
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    await flushPromises()
    expect(wrapper.find('.progress-text').text()).toBe('1 / 2')
  })

  it('navigates home on Escape', async () => {
    const { wrapper, router } = await mountWith([item('sentence-build')])
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    wrapper.unmount()
  })

  it('completes the session and navigates to results from the last exercise', async () => {
    const { wrapper, router, store } = await mountWith([item('sentence-build')])
    const completeSpy = vi.spyOn(store, 'completeSession')
    const sb = wrapper.findComponent({ name: 'SentenceBuilder' })
    sb.vm.$emit('result', { exerciseId: 's-1', correct: true, userAnswer: 'Ich gehe ins Kino.' })
    await flushPromises()

    expect(wrapper.find('.btn-next').text()).toBe('Finish Session')
    await wrapper.find('.btn-next').trigger('click')
    await flushPromises()
    expect(completeSpy).toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/exercises/results')
  })

  it('shows the empty state when the session resolves to no exercises', async () => {
    // Provide sentences/words so startSession runs but yields nothing usable:
    // an empty session combined with empty seed data keeps total at 0.
    const router = makeRouter()
    router.push('/exercises')
    await router.isReady()
    const store = useExerciseStore()
    // Force selectExercises to return nothing by stubbing startSession.
    vi.spyOn(store, 'startSession').mockImplementation(() => {
      store.currentSession = []
    })
    const wrapper = mount(ExerciseView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.empty-session').exists()).toBe(true)
    await wrapper.find('.empty-session .btn-primary').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })
})
