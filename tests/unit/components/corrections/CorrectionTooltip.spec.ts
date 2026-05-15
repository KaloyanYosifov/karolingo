import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CorrectionTooltip from '@/components/corrections/CorrectionTooltip.vue'
import type { CorrectionError } from '@/types'

const error: CorrectionError = {
  original: 'ein Hunger',
  corrected: 'einen Hunger',
  explanation: 'Masculine noun; accusative requires einen.',
  category: 'grammar',
  startIndex: 8,
  endIndex: 18,
}

describe('CorrectionTooltip', () => {
  it('displays the original erroneous text', () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    expect(wrapper.text()).toContain('ein Hunger')
  })

  it('displays the corrected form', () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    expect(wrapper.text()).toContain('einen Hunger')
  })

  it('displays the explanation', () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    expect(wrapper.text()).toContain('Masculine noun')
  })

  it('displays the category badge', () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    expect(wrapper.text().toLowerCase()).toContain('grammar')
  })

  it('emits apply-one event when apply button is clicked', async () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    await wrapper.find('.apply-btn').trigger('click')
    expect(wrapper.emitted('apply-one')).toBeTruthy()
  })

  it('emits ask-why event when ask button is clicked', async () => {
    const wrapper = mount(CorrectionTooltip, { props: { error } })
    await wrapper.find('.ask-why-btn').trigger('click')
    expect(wrapper.emitted('ask-why')).toBeTruthy()
  })
})
