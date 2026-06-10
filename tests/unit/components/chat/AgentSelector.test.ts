import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AgentSelector from '@/components/chat/AgentSelector.vue'
import AgentCard from '@/components/chat/AgentCard.vue'
import type { Agent } from '@/types'

const agents: Agent[] = [
  { id: 'herr-streng', name: 'Herr Streng', persona: 'p', avatar: '🤖', isDefault: true, createdAt: '' },
  { id: 'a2', name: 'Frau Nett', persona: 'p', avatar: '🦊', isDefault: false, createdAt: '' },
]

function factory() {
  return mount(AgentSelector, {
    props: {
      agents,
      activeAgentId: 'a2',
      messageCounts: new Map([['a2', 7]]),
    },
  })
}

describe('AgentSelector', () => {
  it('renders one AgentCard per agent', () => {
    const wrapper = factory()
    expect(wrapper.findAllComponents(AgentCard)).toHaveLength(2)
  })

  it('marks the active agent card active and passes the message count', () => {
    const wrapper = factory()
    const cards = wrapper.findAllComponents(AgentCard)
    expect(cards[0].props('active')).toBe(false)
    expect(cards[1].props('active')).toBe(true)
    expect(cards[1].props('messageCount')).toBe(7)
  })

  it('defaults message count to 0 when not in the map', () => {
    const wrapper = factory()
    const cards = wrapper.findAllComponents(AgentCard)
    expect(cards[0].props('messageCount')).toBe(0)
  })

  it('re-emits select and delete from child cards', () => {
    const wrapper = factory()
    const cards = wrapper.findAllComponents(AgentCard)
    cards[1].vm.$emit('select', 'a2')
    cards[1].vm.$emit('delete', 'a2')
    expect(wrapper.emitted('select')).toEqual([['a2']])
    expect(wrapper.emitted('delete')).toEqual([['a2']])
  })

  it('emits create when the new-agent button is clicked', async () => {
    const wrapper = factory()
    await wrapper.find('.create-agent-btn').trigger('click')
    expect(wrapper.emitted('create')).toBeTruthy()
  })
})
