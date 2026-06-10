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

  it('clears all data after a confirmed prompt', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const clearSpy = vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => {})
    const reloadSpy = vi.fn<(...args: any[]) => any>()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadSpy },
    })

    const wrapper = mountView()
    await wrapper.find('.btn-danger').trigger('click')
    expect(confirmSpy).toHaveBeenCalled()
    expect(clearSpy).toHaveBeenCalled()
    expect(reloadSpy).toHaveBeenCalled()
  })

  it('does nothing when the clear-data prompt is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const clearSpy = vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => {})
    const wrapper = mountView()
    await wrapper.find('.btn-danger').trigger('click')
    expect(clearSpy).not.toHaveBeenCalled()
  })
})
