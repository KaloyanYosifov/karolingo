import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { syncStatus } from '@/services/stateSync'
import { voiceAvailable } from '@/services/capabilities'

const stub = { template: '<div />' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: stub },
      { path: '/exercises', component: stub },
      { path: '/chat', component: stub },
      { path: '/flashcards', component: stub },
      { path: '/phrases', component: stub },
      { path: '/import', component: stub },
      { path: '/settings', component: stub },
    ],
  })
}

describe('App', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders the nav with all primary destinations', async () => {
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    expect(wrapper.text()).toContain('Home')
    expect(wrapper.text()).toContain('Practice')
    expect(wrapper.text()).toContain('Chat')
    expect(wrapper.text()).toContain('Settings')
  })

  it('marks Home active only on the root path', async () => {
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    const sidebarLinks = wrapper.findAll('.nav-link')
    const homeLink = sidebarLinks.find((l) => l.text().includes('Home'))
    expect(homeLink?.classes()).toContain('active')
  })

  it('marks a nested route active via startsWith matching', async () => {
    const router = makeRouter()
    router.push('/exercises')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    const homeLink = wrapper.findAll('.nav-link').find((l) => l.text().includes('Home'))
    const practiceLink = wrapper.findAll('.nav-link').find((l) => l.text().includes('Practice'))
    expect(homeLink?.classes()).not.toContain('active')
    expect(practiceLink?.classes()).toContain('active')
  })

  it('shows the sync status in the main content', async () => {
    syncStatus.failed = true
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    expect(wrapper.find('.main-content').text()).toContain('Not saved')
    syncStatus.failed = false
  })

  it('shows the Speaking sidebar item only when voice is available', async () => {
    const router = makeRouter()
    router.push('/')
    await router.isReady()
    const hasSpeaking = (w: ReturnType<typeof mount>) =>
      w.findAll('.sidebar .nav-link').some((l) => l.text().includes('Speaking'))
    expect(hasSpeaking(mount(App, { global: { plugins: [router] } }))).toBe(true)

    voiceAvailable.value = false
    try {
      expect(hasSpeaking(mount(App, { global: { plugins: [router] } }))).toBe(false)
    } finally {
      voiceAvailable.value = true
    }
  })

  it('shows and dismisses a captured child error', async () => {
    const Boom = {
      setup() {
        throw new Error('child blew up')
      },
      template: '<div />',
    }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: Boom }],
    })
    router.push('/')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.find('.global-error-banner').exists()).toBe(true)
    expect(wrapper.text()).toContain('child blew up')

    await wrapper.find('.global-error-banner button').trigger('click')
    expect(wrapper.find('.global-error-banner').exists()).toBe(false)
  })
})
