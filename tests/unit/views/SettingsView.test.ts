import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import SettingsView from '@/views/SettingsView.vue'
import { useChatStore } from '@/stores/chat'
import { voiceAvailable } from '@/services/capabilities'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }, { path: '/settings', component: SettingsView }],
})

describe('SettingsView — Agent Management', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('displays default agents', async () => {
    const store = useChatStore()
    const wrapper = mount(SettingsView, { global: { plugins: [router] } })
    expect(wrapper.text()).toContain('Herr Streng')
  })

  it('create agent button is visible', async () => {
    const wrapper = mount(SettingsView, { global: { plugins: [router] } })
    const btn = wrapper.find('[data-testid="create-agent-btn"]')
    expect(btn.exists()).toBe(true)
  })

  it('cannot delete default agents', async () => {
    const store = useChatStore()
    const wrapper = mount(SettingsView, { global: { plugins: [router] } })
    const deleteButtons = wrapper.findAll('[data-testid="delete-agent-btn"]')
    expect(deleteButtons).toHaveLength(0)
  })

  it('custom agent has delete button', async () => {
    const store = useChatStore()
    store.createAgent({ name: 'Custom', persona: 'A custom persona', avatar: '🤖' })
    const wrapper = mount(SettingsView, { global: { plugins: [router] } })
    const deleteBtn = wrapper.find('[data-testid="delete-agent-btn"]')
    expect(deleteBtn.exists()).toBe(true)
  })
})

describe('SettingsView — voice capability', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows the Speaking Settings section when voice is available', () => {
    const wrapper = mount(SettingsView, { global: { plugins: [router] } })
    expect(wrapper.text()).toContain('Speaking Settings')
  })

  it('hides the Speaking Settings section when voice is not available', () => {
    voiceAvailable.value = false
    try {
      const wrapper = mount(SettingsView, { global: { plugins: [router] } })
      expect(wrapper.text()).not.toContain('Speaking Settings')
    } finally {
      voiceAvailable.value = true
    }
  })
})
