import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import SettingsView from '@/views/SettingsView.vue'
import { useSettingsStore } from '@/stores/settings'
import { useChatStore } from '@/stores/chat'

vi.mock('@/services/api')

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }],
})

const AgentEditorStub = {
  name: 'AgentEditor',
  props: ['agentId'],
  emits: ['close', 'saved'],
  template: '<div class="agent-editor-stub">editor for {{ agentId ?? "new" }}</div>',
}

function mountView() {
  return mount(SettingsView, {
    global: {
      plugins: [router],
      stubs: { AgentEditor: AgentEditorStub },
    },
  })
}

describe('SettingsView — additional branches', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('updates session size from the range input', async () => {
    const settings = useSettingsStore()
    const wrapper = mountView()
    const range = wrapper.findAll('input[type="range"]')[0]
    ;(range.element as HTMLInputElement).value = '20'
    await range.trigger('input')
    expect(settings.exerciseSessionSize).toBe(20)
  })

  it('updates review ratio from the range input', async () => {
    const settings = useSettingsStore()
    const wrapper = mountView()
    const range = wrapper.findAll('input[type="range"]')[1]
    ;(range.element as HTMLInputElement).value = '0.5'
    await range.trigger('input')
    expect(settings.reviewRatio).toBe(0.5)
  })

  it('toggles a preferred category on and off', async () => {
    const settings = useSettingsStore()
    const wrapper = mountView()
    const chip = wrapper.findAll('.cat-chip').find((c) => c.text() === 'travel')!
    await chip.trigger('click')
    expect(settings.preferredCategories).toContain('travel')
    expect(chip.classes()).toContain('active')

    await chip.trigger('click')
    expect(settings.preferredCategories).not.toContain('travel')
  })

  it('opens the agent editor in create mode', async () => {
    const wrapper = mountView()
    await wrapper.find('[data-testid="create-agent-btn"]').trigger('click')
    const editor = wrapper.findComponent(AgentEditorStub)
    expect(editor.exists()).toBe(true)
    expect(editor.props('agentId')).toBeUndefined()
  })

  it('opens the agent editor in edit mode for a specific agent', async () => {
    const chat = useChatStore()
    const firstAgent = Array.from(chat.agents.values())[0]
    const wrapper = mountView()
    const editBtn = wrapper.findAll('.btn-edit')[0]
    await editBtn.trigger('click')
    const editor = wrapper.findComponent(AgentEditorStub)
    expect(editor.props('agentId')).toBe(firstAgent.id)
  })

  it('closes the editor when it emits saved', async () => {
    const wrapper = mountView()
    await wrapper.find('[data-testid="create-agent-btn"]').trigger('click')
    expect(wrapper.findComponent(AgentEditorStub).exists()).toBe(true)
    wrapper.findComponent(AgentEditorStub).vm.$emit('saved')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(AgentEditorStub).exists()).toBe(false)
  })

  it('closes the editor when it emits close', async () => {
    const wrapper = mountView()
    await wrapper.find('[data-testid="create-agent-btn"]').trigger('click')
    wrapper.findComponent(AgentEditorStub).vm.$emit('close')
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent(AgentEditorStub).exists()).toBe(false)
  })

  it('deletes a custom agent', async () => {
    const chat = useChatStore()
    chat.createAgent({ name: 'Custom', persona: 'A persona', avatar: '🤖' })
    const wrapper = mountView()
    expect(wrapper.text()).toContain('Custom')
    await wrapper.find('[data-testid="delete-agent-btn"]').trigger('click')
    expect(wrapper.text()).not.toContain('Custom')
  })

  it('removes the local keys except pre-sync copies and reloads after a confirmed prompt', async () => {
    localStorage.clear()
    localStorage.setItem('flashcard', '{}')
    localStorage.setItem('sync:flashcard', '{"rev":"r1","dirty":false}')
    localStorage.setItem('exercise', '{}')
    localStorage.setItem('pre-sync:flashcard', '{"old":true}')
    localStorage.setItem('pre-sync:chat', '{"old":true}')
    localStorage.setItem('before-restore:chat', '{"old":true}')
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const reloadSpy = vi.fn<(...args: any[]) => any>()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadSpy },
    })

    const wrapper = mountView()
    const button = wrapper.find('.btn-danger')
    expect(button.text()).toBe('Reset this browser')
    await button.trigger('click')

    expect(confirmSpy).toHaveBeenCalledWith(
      'This removes the data in this browser and loads the saved copy from the server. Changes that are not saved yet are lost.',
    )
    expect(Object.keys(localStorage).sort()).toEqual(['before-restore:chat', 'pre-sync:chat', 'pre-sync:flashcard'])
    expect(localStorage.getItem('pre-sync:flashcard')).toBe('{"old":true}')
    expect(reloadSpy).toHaveBeenCalled()
  })

  it('does nothing when the reset prompt is cancelled', async () => {
    localStorage.clear()
    localStorage.setItem('flashcard', '{}')
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const wrapper = mountView()
    await wrapper.find('.btn-danger').trigger('click')
    expect(localStorage.getItem('flashcard')).toBe('{}')
  })
})
