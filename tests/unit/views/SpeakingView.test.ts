import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import SpeakingView from '@/views/SpeakingView.vue'
import SpeakingCard from '@/components/speaking/SpeakingCard.vue'
import PronunciationFeedback from '@/components/speaking/PronunciationFeedback.vue'
import { apiPronounce } from '@/services/api'

vi.mock('@/services/api')
vi.mock('@/services/llm', () => ({
  pronunciationTip: vi.fn().mockResolvedValue(''),
  judgeSynonyms: vi.fn().mockResolvedValue([]),
}))
const mockPronounce = vi.mocked(apiPronounce)

const stub = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/speaking', component: SpeakingView },
    ],
  })
}

async function mountView() {
  const router = makeRouter()
  router.push('/speaking')
  await router.isReady()
  const wrapper = mount(SpeakingView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('SpeakingView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockPronounce.mockReset()
    mockPronounce.mockResolvedValue({
      text: 'Hallo',
      words: [{ word: 'Hallo', start: 0, end: 0.3, probability: 0.9 }],
      segments: [],
    })
  })

  it('starts a session and shows a speaking card', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(true)
    expect(wrapper.text()).toContain('1 /')
  })

  it('scores a recording and shows feedback, then advances on next', async () => {
    const { wrapper } = await mountView()
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()

    expect(mockPronounce).toHaveBeenCalledOnce()
    const feedback = wrapper.findComponent(PronunciationFeedback)
    expect(feedback.exists()).toBe(true)

    feedback.vm.$emit('next')
    await flushPromises()
    // back to a card for the next item
    expect(wrapper.findComponent(PronunciationFeedback).exists()).toBe(false)
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(true)
    expect(wrapper.text()).toContain('2 /')
  })

  it('retry clears feedback and returns to the card', async () => {
    const { wrapper } = await mountView()
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    wrapper.findComponent(PronunciationFeedback).vm.$emit('retry')
    await flushPromises()
    expect(wrapper.findComponent(PronunciationFeedback).exists()).toBe(false)
    expect(wrapper.findComponent(SpeakingCard).exists()).toBe(true)
    expect(wrapper.text()).toContain('1 /')
  })

  it('shows an error when scoring fails', async () => {
    mockPronounce.mockRejectedValue(new Error('boom'))
    const { wrapper } = await mountView()
    wrapper.findComponent(SpeakingCard).vm.$emit('record', new Blob(['x']))
    await flushPromises()
    expect(wrapper.find('.error-banner').exists()).toBe(true)
  })
})
