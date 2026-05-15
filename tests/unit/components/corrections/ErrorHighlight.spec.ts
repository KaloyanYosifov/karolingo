import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ErrorHighlight from '@/components/corrections/ErrorHighlight.vue'
import type { CorrectionError } from '@/types'

const makeError = (overrides: Partial<CorrectionError> = {}): CorrectionError => ({
  original: 'ein Hunger',
  corrected: 'einen Hunger',
  explanation: 'Masculine noun, accusative requires einen.',
  category: 'grammar',
  startIndex: 8,
  endIndex: 18,
  ...overrides,
})

const content = 'Ich habe ein Hunger heute.'

describe('ErrorHighlight', () => {
  it('renders text before the error span', () => {
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [makeError()] },
    })
    expect(wrapper.text()).toContain('Ich habe')
  })

  it('renders text after the error span', () => {
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [makeError()] },
    })
    expect(wrapper.text()).toContain('heute.')
  })

  it('wraps the error span in a highlighted element', () => {
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [makeError()] },
    })
    const highlight = wrapper.find('.error-span')
    expect(highlight.exists()).toBe(true)
    expect(highlight.text()).toContain('ein Hunger')
  })

  it('falls back to indexOf when offset does not match', () => {
    const error = makeError({ startIndex: 0, endIndex: 3 })
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [error] },
    })
    // with wrong offsets, indexOf fallback locates 'ein Hunger' and wraps it
    expect(wrapper.find('.error-span').exists()).toBe(true)
  })

  it('renders plain text when error not found at all', () => {
    const error = makeError({ original: 'xyz_not_found', startIndex: 0, endIndex: 3 })
    const wrapper = mount(ErrorHighlight, {
      props: { content: 'Some other text.', errors: [error] },
    })
    expect(wrapper.find('.error-span').exists()).toBe(false)
    expect(wrapper.text()).toContain('Some other text.')
  })

  it('renders multiple highlighted spans for multiple errors', () => {
    const errors: CorrectionError[] = [
      makeError({ original: 'ein', corrected: 'einen', startIndex: 8, endIndex: 11 }),
      makeError({
        original: 'heute',
        corrected: 'jetzt',
        category: 'vocabulary',
        startIndex: 19,
        endIndex: 24,
      }),
    ]
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors },
    })
    expect(wrapper.findAll('.error-span')).toHaveLength(2)
  })

  it('opens tooltip on span click', async () => {
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [makeError()] },
    })
    const span = wrapper.find('.error-span')
    await span.trigger('click')
    expect(wrapper.find('.correction-tooltip').exists()).toBe(true)
  })

  it('emits ask-why event with error when ask button in tooltip is clicked', async () => {
    const wrapper = mount(ErrorHighlight, {
      props: { content, errors: [makeError()] },
    })
    // open tooltip
    await wrapper.find('.error-span').trigger('click')
    // click the ask-why button inside the tooltip
    const askBtn = wrapper.find('.ask-why-btn')
    expect(askBtn.exists()).toBe(true)
    await askBtn.trigger('click')
    const events = wrapper.emitted('ask-why')
    expect(events).toBeTruthy()
    expect(events?.[0]?.[0]).toMatchObject({ original: 'ein Hunger' })
  })
})
