import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ChatView from '@/views/ChatView.vue'
import { useChatStore } from '@/stores/chat'
import { useFlashcardStore } from '@/stores/flashcard'
import * as llm from '@/services/llm'
import { fetchDictionary } from '@/services/dictionary'

vi.mock('@/services/api')

vi.mock('@/services/llm', () => ({
  chatCompletion: vi.fn<(...args: any[]) => any>(),
  chatCompletionText: vi.fn<(...args: any[]) => any>(),
  analyzeCorrections: vi.fn<(...args: any[]) => any>(),
  lookupWord: vi.fn<(...args: any[]) => any>(),
  explainSelection: vi.fn<(...args: any[]) => any>(),
  translateWord: vi.fn<(...args: any[]) => any>(),
  exampleSentence: vi.fn<(...args: any[]) => any>(),
}))

vi.mock('@/services/dictionary', () => ({
  fetchDictionary: vi.fn<(...args: any[]) => any>(),
}))

const mockLlm = vi.mocked(llm)
const mockFetchDictionary = vi.mocked(fetchDictionary)

// Helper async generators.
async function* gen(...tokens: string[]) {
  for (const t of tokens) yield t
}
async function* throwingGen(): AsyncIterable<string> {
  throw new Error('LLM down')
  // oxlint-disable-next-line require-yield -- never reached; the throw is the point
  yield ''
}

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/chat/:agentId?', name: 'chat', component: ChatView },
    ],
  })
}

async function mountView(initialPath = '/chat') {
  const router = makeRouter()
  router.push(initialPath)
  await router.isReady()
  const wrapper = mount(ChatView, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('ChatView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    // Make scrollToBottom's rAF resolve immediately.
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 0
    })
    // jsdom has no scrollIntoView.
    Element.prototype.scrollIntoView = vi.fn<(...args: any[]) => any>()
    mockLlm.chatCompletion.mockImplementation(() => gen('Hallo', ' Welt'))
    mockLlm.analyzeCorrections.mockResolvedValue(null)
    mockFetchDictionary.mockResolvedValue({ meanings: [], sourceUrl: '' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the active agent header with name and message count', async () => {
    const { wrapper } = await mountView()
    const store = useChatStore()
    const agent = store.agents.get(store.activeAgentId)!
    expect(wrapper.find('.agent-name').text()).toBe(agent.name)
    expect(wrapper.find('.agent-count').text()).toContain('0 messages')
  })

  it('shows the empty-chat hint when there are no messages', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.find('.empty-chat').exists()).toBe(true)
    expect(wrapper.text()).toContain('Start a conversation')
  })

  it('switches to the agent from the route param on mount', async () => {
    const store = useChatStore()
    // herr-streng is the default; pick a different default agent id present in the map.
    const otherId = Array.from(store.agents.keys()).find((id) => id !== 'herr-streng')!
    const { wrapper } = await mountView(`/chat/${otherId}`)
    expect(store.activeAgentId).toBe(otherId)
    // selector hidden when entered via a specific agent route
    expect(wrapper.find('.agent-selector-panel').exists()).toBe(false)
  })

  it('reacts to a route param change via the watcher', async () => {
    const store = useChatStore()
    const otherId = Array.from(store.agents.keys()).find((id) => id !== 'herr-streng')!
    const { router } = await mountView('/chat')
    await router.push(`/chat/${otherId}`)
    await flushPromises()
    expect(store.activeAgentId).toBe(otherId)
  })

  it('sends a message, streams tokens, then persists into history', async () => {
    const { wrapper } = await mountView()
    const store = useChatStore()
    const settings = (await import('@/stores/settings')).useSettingsStore()
    settings.correctionsEnabled = false

    wrapper.findComponent({ name: 'ChatInput' }).vm.$emit('send', 'Guten Tag')
    await flushPromises()

    expect(mockLlm.chatCompletion).toHaveBeenCalledOnce()
    const history = store.agentMemories.get(store.activeAgentId)!.conversationHistory
    expect(history.some((m) => m.role === 'user' && m.content === 'Guten Tag')).toBe(true)
    expect(history.some((m) => m.role === 'assistant' && m.content === 'Hallo Welt')).toBe(true)
    expect(wrapper.find('.message-content').exists()).toBe(true)
  })

  it('ignores a second send while one is in flight', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((r) => (release = r))
    mockLlm.chatCompletion.mockImplementation(async function* () {
      await gate
      yield 'done'
    })
    const { wrapper } = await mountView()
    const input = wrapper.findComponent({ name: 'ChatInput' })
    input.vm.$emit('send', 'first')
    await flushPromises()
    input.vm.$emit('send', 'second') // should be ignored, isWaiting === true
    await flushPromises()
    release()
    await flushPromises()
    expect(mockLlm.chatCompletion).toHaveBeenCalledOnce()
  })

  it('shows the unavailable banner when the LLM stream fails', async () => {
    mockLlm.chatCompletion.mockImplementation(() => throwingGen())
    const { wrapper } = await mountView()
    const settings = (await import('@/stores/settings')).useSettingsStore()
    settings.correctionsEnabled = false
    wrapper.findComponent({ name: 'ChatInput' }).vm.$emit('send', 'Hallo')
    await flushPromises()
    expect(wrapper.find('.llm-unavailable-banner').exists()).toBe(true)
  })

  it('toggles the agent selector and corrections settings', async () => {
    const { wrapper } = await mountView()
    const settings = (await import('@/stores/settings')).useSettingsStore()
    // selector starts visible at /chat
    expect(wrapper.find('.agent-selector-panel').exists()).toBe(true)
    await wrapper.find('.toggle-selector-btn').trigger('click')
    expect(wrapper.find('.agent-selector-panel').exists()).toBe(false)

    const before = settings.correctionsEnabled
    await wrapper.find('.corrections-toggle-btn').trigger('click')
    expect(settings.correctionsEnabled).toBe(!before)
  })

  it('toggles the correction summary panel', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.find('.summary-panel').exists()).toBe(false)
    await wrapper.find('.summary-btn').trigger('click')
    expect(wrapper.find('.summary-panel').exists()).toBe(true)
  })

  it('selects an agent from the selector and navigates', async () => {
    const store = useChatStore()
    const otherId = Array.from(store.agents.keys()).find((id) => id !== 'herr-streng')!
    const { wrapper, router } = await mountView('/chat')
    wrapper.findComponent({ name: 'AgentSelector' }).vm.$emit('select', otherId)
    await flushPromises()
    expect(store.activeAgentId).toBe(otherId)
    expect(router.currentRoute.value.path).toBe(`/chat/${otherId}`)
    expect(wrapper.find('.agent-selector-panel').exists()).toBe(false)
  })

  it('deletes an agent and switches away when it was active', async () => {
    const store = useChatStore()
    const custom = store.createAgent({ name: 'Temp', persona: 'p', avatar: '🤖' })
    store.switchAgent(custom.id)
    const delSpy = vi.spyOn(store, 'deleteAgent')
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'AgentSelector' }).vm.$emit('delete', custom.id)
    await flushPromises()
    expect(store.activeAgentId).toBe('herr-streng')
    expect(delSpy).toHaveBeenCalledWith(custom.id)
    expect(store.agents.has(custom.id)).toBe(false)
  })

  it('opens the editor and creates a new agent', async () => {
    const store = useChatStore()
    const { wrapper, router } = await mountView('/chat')
    wrapper.findComponent({ name: 'AgentSelector' }).vm.$emit('create')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'AgentEditor' }).exists()).toBe(true)

    const editor = wrapper.findComponent({ name: 'AgentEditor' })
    const created = store.createAgent({ name: 'Fresh', persona: 'p', avatar: '🤖' })
    editor.vm.$emit('saved', created.id)
    await flushPromises()
    expect(store.activeAgentId).toBe(created.id)
    expect(router.currentRoute.value.path).toBe(`/chat/${created.id}`)
    // editor closed
    expect(wrapper.findComponent({ name: 'AgentEditor' }).exists()).toBe(false)
  })

  it('clears context when the confirm dialog is accepted', async () => {
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'user',
      content: 'x',
      timestamp: new Date().toISOString(),
    })
    const clearSpy = vi.spyOn(store, 'clearAgentMemory')
    vi.stubGlobal('confirm', vi.fn<(...args: any[]) => any>().mockReturnValue(true))
    const { wrapper } = await mountView('/chat')
    await wrapper.find('.clear-btn').trigger('click')
    expect(clearSpy).toHaveBeenCalledWith(store.activeAgentId)
  })

  it('does not clear context when the confirm dialog is cancelled', async () => {
    const store = useChatStore()
    const clearSpy = vi.spyOn(store, 'clearAgentMemory')
    vi.stubGlobal('confirm', vi.fn<(...args: any[]) => any>().mockReturnValue(false))
    const { wrapper } = await mountView('/chat')
    await wrapper.find('.clear-btn').trigger('click')
    expect(clearSpy).not.toHaveBeenCalled()
  })

  it('opens the selection menu on a lookup event from a message', async () => {
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus ist schön.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', {
      text: 'Haus',
      context: 'Das Haus ist schön.',
      x: 10,
      y: 20,
    })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'SelectionMenu' }).exists()).toBe(true)
  })

  it('forwards an ask-why question to the chat input prefill', async () => {
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'user',
      content: 'falsch',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('ask-why', 'Warum?')
    await wrapper.vm.$nextTick()
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('Warum?')
  })

  it('runs a dictionary lookup and streams content into the modal', async () => {
    mockLlm.lookupWord.mockReturnValue(gen('eine ', 'Notiz'))
    mockFetchDictionary.mockResolvedValue({
      meanings: [{ german: 'Haus', english: 'house' }],
      sourceUrl: 'https://dict.cc/?s=Haus',
    })
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', {
      text: 'Haus',
      context: 'Das Haus.',
      x: 1,
      y: 1,
    })
    await flushPromises()
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('dictionary')
    await flushPromises()

    const modal = wrapper.findComponent({ name: 'WordLookupModal' })
    expect(modal.exists()).toBe(true)
    expect(modal.props('content')).toBe('eine Notiz')
    expect(modal.props('meanings')).toHaveLength(1)
    expect(mockLlm.lookupWord).toHaveBeenCalledWith('Haus', 'Das Haus.')
  })

  it('shows a fallback message when an AI lookup fails with no content', async () => {
    mockLlm.explainSelection.mockReturnValue(throwingGen())
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', {
      text: 'Haus',
      context: 'ctx',
      x: 1,
      y: 1,
    })
    await flushPromises()
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('ask-ai')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'WordLookupModal' }).props('content')).toMatch(/unavailable/i)
  })

  it('adds a dictionary lookup to the flashcard deck', async () => {
    mockLlm.lookupWord.mockReturnValue(gen('note'))
    mockFetchDictionary.mockResolvedValue({
      meanings: [{ german: 'Haus', english: 'house' }],
      sourceUrl: '',
    })
    const flashcards = useFlashcardStore()
    const addSpy = vi.spyOn(flashcards, 'addCard')
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', {
      text: 'Haus',
      context: 'Das Haus.',
      x: 1,
      y: 1,
    })
    await flushPromises()
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('dictionary')
    await flushPromises()

    wrapper.findComponent({ name: 'WordLookupModal' }).vm.$emit('add-to-deck')
    await flushPromises()

    expect(addSpy).toHaveBeenCalledOnce()
    expect(addSpy.mock.calls[0][0]).toMatchObject({ front: 'Haus', back: 'house' })
    expect(wrapper.findComponent({ name: 'WordLookupModal' }).props('added')).toBe(true)
  })

  it('closes the lookup modal and selection menu', async () => {
    mockLlm.explainSelection.mockReturnValue(gen('text'))
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', {
      text: 'Haus',
      context: 'ctx',
      x: 1,
      y: 1,
    })
    await flushPromises()
    // close the menu directly
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('close')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'SelectionMenu' }).exists()).toBe(false)

    // re-open via a fresh lookup, run ai, then close the modal
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', { text: 'Haus', context: 'c', x: 1, y: 1 })
    await flushPromises()
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('ask-ai')
    await flushPromises()
    wrapper.findComponent({ name: 'WordLookupModal' }).vm.$emit('close')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'WordLookupModal' }).exists()).toBe(false)
  })

  it('uses dictionary fallback source url when fetchDictionary rejects', async () => {
    mockLlm.lookupWord.mockReturnValue(gen('n'))
    mockFetchDictionary.mockRejectedValue(new Error('net'))
    const store = useChatStore()
    store.agentMemories.get(store.activeAgentId)!.conversationHistory.push({
      role: 'assistant',
      content: 'Das Haus.',
      timestamp: new Date().toISOString(),
    })
    const { wrapper } = await mountView('/chat')
    wrapper.findComponent({ name: 'ChatMessage' }).vm.$emit('lookup', { text: 'Haus', context: 'c', x: 1, y: 1 })
    await flushPromises()
    wrapper.findComponent({ name: 'SelectionMenu' }).vm.$emit('dictionary')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'WordLookupModal' }).props('sourceUrl')).toContain('dict.cc')
  })
})
