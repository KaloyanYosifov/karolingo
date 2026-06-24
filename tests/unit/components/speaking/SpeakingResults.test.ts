import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SpeakingResults from '@/components/speaking/SpeakingResults.vue'
import type { PronunciationResult } from '@/types'

function result(itemId: string, overall: number, trouble: string[] = []): PronunciationResult {
  return {
    itemId,
    target: `target-${itemId}`,
    transcript: '',
    perWord: [],
    intelligibility: overall / 100,
    clarity: overall / 100,
    overall,
    quality: Math.round(overall / 20),
    troubleWords: trouble,
    attemptedAt: '2026-06-24T10:00:00.000Z',
  }
}

describe('SpeakingResults', () => {
  it('shows the average score and lines practiced', () => {
    const wrapper = mount(SpeakingResults, {
      props: { results: [result('a', 80), result('b', 40)] },
    })
    expect(wrapper.find('.score-number').text()).toBe('60')
    expect(wrapper.find('.count-value').text()).toBe('2')
  })

  it('lists trouble words and the lines to revisit', () => {
    const wrapper = mount(SpeakingResults, {
      props: { results: [result('a', 90, []), result('b', 45, ['gehe', 'Hause'])] },
    })
    expect(wrapper.text()).toContain('gehe')
    expect(wrapper.find('.revisit-list').text()).toContain('target-b')
  })

  it('celebrates a clean session with no weak lines', () => {
    const wrapper = mount(SpeakingResults, { props: { results: [result('a', 90), result('b', 85)] } })
    expect(wrapper.find('.perfect').exists()).toBe(true)
  })

  it('emits again and home', async () => {
    const wrapper = mount(SpeakingResults, { props: { results: [result('a', 80)] } })
    await wrapper.find('.btn-secondary').trigger('click')
    await wrapper.find('.btn-primary').trigger('click')
    expect(wrapper.emitted('again')).toBeTruthy()
    expect(wrapper.emitted('home')).toBeTruthy()
  })
})
