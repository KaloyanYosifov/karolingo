import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PronunciationFeedback from '@/components/speaking/PronunciationFeedback.vue'
import type { PronunciationResult } from '@/types'

const result: PronunciationResult = {
  itemId: 's-1',
  target: 'Ich gehe nach Hause',
  transcript: 'Ich geh nach haus',
  perWord: [
    { target: 'Ich', status: 'good', probability: 0.95 },
    { target: 'gehe', status: 'shaky', probability: 0.4 },
    { target: 'nach', status: 'good', probability: 0.9 },
    { target: 'Hause', status: 'wrong', spoken: 'haus', probability: 0.5 },
  ],
  intelligibility: 0.75,
  clarity: 0.6,
  overall: 69,
  quality: 3,
  troubleWords: ['gehe', 'Hause'],
  attemptedAt: '2026-06-24T10:00:00.000Z',
}

describe('PronunciationFeedback', () => {
  it('renders a status class per target word', () => {
    const wrapper = mount(PronunciationFeedback, { props: { result } })
    const words = wrapper.findAll('.per-word .word')
    expect(words).toHaveLength(4)
    expect(words[0].classes()).toContain('good')
    expect(words[1].classes()).toContain('shaky')
    expect(words[3].classes()).toContain('wrong')
  })

  it('shows the transcript and the scores', () => {
    const wrapper = mount(PronunciationFeedback, { props: { result } })
    expect(wrapper.text()).toContain('Ich geh nach haus')
    expect(wrapper.find('.score-number').text()).toBe('69')
    expect(wrapper.text()).toContain('75%')
  })

  it('shows the intelligibility disclaimer (FR-016)', () => {
    const wrapper = mount(PronunciationFeedback, { props: { result } })
    expect(wrapper.find('.disclaimer').text()).toMatch(/intelligibility|understood you/i)
  })

  it('shows a coaching tip when provided', () => {
    const wrapper = mount(PronunciationFeedback, { props: { result, tip: 'Watch your ü sound' } })
    expect(wrapper.find('.tip').text()).toContain('Watch your ü sound')
  })

  it('emits retry and next', async () => {
    const wrapper = mount(PronunciationFeedback, { props: { result } })
    await wrapper.find('.btn-secondary').trigger('click')
    await wrapper.find('.btn-primary').trigger('click')
    expect(wrapper.emitted('retry')).toBeTruthy()
    expect(wrapper.emitted('next')).toBeTruthy()
  })

  it('labels the last item action as Finish', () => {
    const wrapper = mount(PronunciationFeedback, { props: { result, isLast: true } })
    expect(wrapper.find('.btn-primary').text()).toBe('Finish')
  })
})
