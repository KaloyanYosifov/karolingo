import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import NoErrorsBadge from '@/components/common/NoErrorsBadge.vue'

describe('NoErrorsBadge', () => {
  it('renders a no-errors indicator', () => {
    const wrapper = mount(NoErrorsBadge, { props: { feedback: 'Perfekt!' } })
    expect(wrapper.find('.no-errors-badge').exists()).toBe(true)
  })

  it('shows the feedback text', () => {
    const wrapper = mount(NoErrorsBadge, { props: { feedback: 'Perfekt! No mistakes.' } })
    expect(wrapper.text()).toContain('Perfekt!')
  })

  it('renders a checkmark indicator', () => {
    const wrapper = mount(NoErrorsBadge, { props: { feedback: 'Great!' } })
    expect(wrapper.html()).toContain('✓')
  })
})
