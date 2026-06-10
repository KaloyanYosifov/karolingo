import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AgentEditor from '@/components/chat/AgentEditor.vue'
import { useChatStore } from '@/stores/chat'

vi.mock('@/services/api')

describe('AgentEditor', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows the New Agent heading and create label with no agentId', () => {
    const wrapper = mount(AgentEditor)
    expect(wrapper.text()).toContain('New Agent')
    expect(wrapper.find('.btn-save').text()).toContain('Create Agent')
  })

  it('disables save until name and persona are filled', async () => {
    const wrapper = mount(AgentEditor)
    const save = wrapper.find('.btn-save')
    expect((save.element as HTMLButtonElement).disabled).toBe(true)

    await wrapper.find('input[type="text"]').setValue('Frau Klein')
    expect((save.element as HTMLButtonElement).disabled).toBe(true)

    await wrapper.find('.textarea').setValue('Be nice and helpful')
    expect((save.element as HTMLButtonElement).disabled).toBe(false)
  })

  it('does nothing when save is invoked with blank fields', async () => {
    const store = useChatStore()
    const spy = vi.spyOn(store, 'createAgent')
    const wrapper = mount(AgentEditor)
    // Whitespace only — should be rejected by the trim guard.
    await wrapper.find('input[type="text"]').setValue('   ')
    await wrapper.find('.textarea').setValue('   ')
    ;(wrapper.vm as unknown as { save: () => void }).save?.()
    expect(spy).not.toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('creates a new agent and emits saved with the new id', async () => {
    const store = useChatStore()
    const spy = vi.spyOn(store, 'createAgent')
    const wrapper = mount(AgentEditor)
    await wrapper.find('input[type="text"]').setValue('Frau Klein')
    await wrapper.find('.textarea').setValue('Be nice and helpful')
    await wrapper.find('.btn-save').trigger('click')

    expect(spy).toHaveBeenCalledWith({
      name: 'Frau Klein',
      avatar: '🤖',
      persona: 'Be nice and helpful',
    })
    const emitted = wrapper.emitted('saved')
    expect(emitted).toBeTruthy()
    expect(store.agents.has(emitted![0][0] as string)).toBe(true)
  })

  it('selects an avatar suggestion', async () => {
    const wrapper = mount(AgentEditor)
    const option = wrapper.findAll('.avatar-option')[5]
    await option.trigger('click')
    expect(option.classes()).toContain('active')
  })

  it('edits an existing agent in place and emits saved with its id', async () => {
    const store = useChatStore()
    const created = store.createAgent({ name: 'Old', persona: 'Old persona', avatar: '🦊' })
    const wrapper = mount(AgentEditor, { props: { agentId: created.id } })

    expect(wrapper.text()).toContain('Edit Agent')
    expect(wrapper.find('.btn-save').text()).toContain('Save Changes')
    expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('Old')

    await wrapper.find('input[type="text"]').setValue('New Name')
    await wrapper.find('.textarea').setValue('New persona')
    await wrapper.find('.btn-save').trigger('click')

    expect(store.agents.get(created.id)!.name).toBe('New Name')
    expect(store.agents.get(created.id)!.persona).toBe('New persona')
    expect(wrapper.emitted('saved')).toEqual([[created.id]])
  })

  it('emits close on the header close and cancel buttons', async () => {
    const wrapper = mount(AgentEditor)
    await wrapper.find('.btn-close').trigger('click')
    await wrapper.find('.btn-cancel').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
