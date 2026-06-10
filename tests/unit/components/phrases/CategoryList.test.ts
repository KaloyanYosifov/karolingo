import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CategoryList from '@/components/phrases/CategoryList.vue'

describe('CategoryList', () => {
  it('renders all categories with "all" labelled as "All"', () => {
    const wrapper = mount(CategoryList, { props: { modelValue: 'all' } })
    const chips = wrapper.findAll('.category-chip')
    expect(chips).toHaveLength(7)
    expect(chips[0].text()).toBe('All')
    expect(wrapper.text()).toContain('Greetings')
    expect(wrapper.text()).toContain('Filler-words')
  })

  it('marks the selected category as active', () => {
    const wrapper = mount(CategoryList, { props: { modelValue: 'slang' } })
    const active = wrapper.find('.category-chip.active')
    expect(active.text()).toBe('Slang')
    expect(wrapper.findAll('.category-chip.active')).toHaveLength(1)
  })

  it('emits update:modelValue with the clicked category', async () => {
    const wrapper = mount(CategoryList, { props: { modelValue: 'all' } })
    const chips = wrapper.findAll('.category-chip')
    await chips[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['greetings'])
  })
})
