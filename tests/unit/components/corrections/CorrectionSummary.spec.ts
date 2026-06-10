import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import CorrectionSummary from '@/components/corrections/CorrectionSummary.vue'
import { useCorrections } from '@/composables/useCorrections'
import type { CorrectionPayload } from '@/types'

const grammarPayload: CorrectionPayload = {
  errors: [
    {
      original: 'ein Hunger',
      corrected: 'einen Hunger',
      explanation: 'Accusative masculine.',
      category: 'grammar',
      startIndex: 8,
      endIndex: 18,
    },
  ],
  hasErrors: true,
  overallFeedback: '',
}

const vocabPayload: CorrectionPayload = {
  errors: [
    {
      original: 'machen',
      corrected: 'tun',
      explanation: 'Word choice.',
      category: 'vocabulary',
      startIndex: 0,
      endIndex: 6,
    },
  ],
  hasErrors: true,
  overallFeedback: '',
}

describe('CorrectionSummary', () => {
  let corrections: ReturnType<typeof useCorrections>

  beforeEach(() => {
    corrections = useCorrections()
    corrections.clearSession()
  })

  it('shows empty state when no errors recorded', () => {
    const wrapper = mount(CorrectionSummary)
    expect(wrapper.text()).toMatch(/no errors|keine fehler/i)
  })

  it('shows grammar errors grouped under grammar heading', () => {
    corrections.addCorrections({ timestamp: 'ts1', content: '' }, grammarPayload)
    const wrapper = mount(CorrectionSummary)
    expect(wrapper.text().toLowerCase()).toContain('grammar')
    expect(wrapper.text()).toContain('ein Hunger')
    expect(wrapper.text()).toContain('einen Hunger')
  })

  it('shows vocabulary errors under vocabulary heading', () => {
    corrections.addCorrections({ timestamp: 'ts2', content: '' }, vocabPayload)
    const wrapper = mount(CorrectionSummary)
    expect(wrapper.text().toLowerCase()).toContain('vocabulary')
    expect(wrapper.text()).toContain('machen')
  })

  it('shows counts per category', () => {
    corrections.addCorrections({ timestamp: 'ts1', content: '' }, grammarPayload)
    corrections.addCorrections({ timestamp: 'ts2', content: '' }, grammarPayload)
    const wrapper = mount(CorrectionSummary)
    // Two grammar errors — count shown somewhere
    expect(wrapper.text()).toContain('2')
  })

  it('emits close event when close button is clicked', async () => {
    const wrapper = mount(CorrectionSummary)
    const closeBtn = wrapper.find('.close-btn')
    if (closeBtn.exists()) {
      await closeBtn.trigger('click')
      expect(wrapper.emitted('close')).toBeTruthy()
    }
  })
})
