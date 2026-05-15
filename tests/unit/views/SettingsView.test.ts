import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import SettingsView from '@/views/SettingsView.vue'
import { useChatStore } from '@/stores/chat'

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
