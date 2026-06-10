import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AgentCard from '@/components/chat/AgentCard.vue'
import type { Agent } from '@/types'

const baseAgent: Agent = {
  id: 'a1',
  name: 'Frau Schmidt',
  persona: 'Strict teacher',
  avatar: '👩‍🏫',
  isDefault: false,
  createdAt: new Date().toISOString(),
}

describe('AgentCard', () => {
  it('renders name, avatar and message count', () => {
    const wrapper = mount(AgentCard, { props: { agent: baseAgent, messageCount: 5 } })
    expect(wrapper.text()).toContain('Frau Schmidt')
    expect(wrapper.text()).toContain('👩‍🏫')
    expect(wrapper.text()).toContain('5 messages')
  })

  it('falls back to robot avatar and 0 messages when not provided', () => {
    const wrapper = mount(AgentCard, {
      props: { agent: { ...baseAgent, avatar: undefined } },
    })
    expect(wrapper.text()).toContain('🤖')
    expect(wrapper.text()).toContain('0 messages')
  })

  it('applies active class and renders active indicator when active', () => {
    const wrapper = mount(AgentCard, { props: { agent: baseAgent, active: true } })
    expect(wrapper.find('.agent-card.active').exists()).toBe(true)
    expect(wrapper.find('.active-indicator').exists()).toBe(true)
  })

  it('does not render active indicator when inactive', () => {
    const wrapper = mount(AgentCard, { props: { agent: baseAgent, active: false } })
    expect(wrapper.find('.active-indicator').exists()).toBe(false)
  })

  it('emits select on click and on enter keydown', async () => {
    const wrapper = mount(AgentCard, { props: { agent: baseAgent } })
    await wrapper.find('.agent-card').trigger('click')
    await wrapper.find('.agent-card').trigger('keydown.enter')
    expect(wrapper.emitted('select')).toHaveLength(2)
    expect(wrapper.emitted('select')![0]).toEqual(['a1'])
  })

  it('shows delete button for non-default agents and emits delete without selecting', async () => {
    const wrapper = mount(AgentCard, { props: { agent: baseAgent } })
    const del = wrapper.find('.delete-btn')
    expect(del.exists()).toBe(true)
    await del.trigger('click')
    expect(wrapper.emitted('delete')).toEqual([['a1']])
    // @click.stop should prevent the select emit from firing
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('hides delete button for default agents', () => {
    const wrapper = mount(AgentCard, {
      props: { agent: { ...baseAgent, isDefault: true } },
    })
    expect(wrapper.find('.delete-btn').exists()).toBe(false)
  })
})
