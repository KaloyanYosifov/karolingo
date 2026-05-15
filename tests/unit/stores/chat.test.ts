import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useChatStore } from '@/stores/chat'

describe('chatStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('initializes with default agents', () => {
    const store = useChatStore()
    expect(store.agents.size).toBeGreaterThanOrEqual(2)
    const agentIds = Array.from(store.agents.keys())
    expect(agentIds).toContain('herr-streng')
    expect(agentIds).toContain('freundin-lisa')
  })

  it('createAgent persists the agent', () => {
    const store = useChatStore()
    const agent = store.createAgent({
      name: 'Test Agent',
      persona: 'You are a helpful test agent.',
      avatar: '🤖',
    })
    expect(store.agents.has(agent.id)).toBe(true)
    expect(store.agents.get(agent.id)!.name).toBe('Test Agent')
  })

  it('deleteAgent removes non-default agents', () => {
    const store = useChatStore()
    const agent = store.createAgent({ name: 'Temp Agent', persona: 'Test' })
    store.deleteAgent(agent.id)
    expect(store.agents.has(agent.id)).toBe(false)
  })

  it('cannot delete default agents', () => {
    const store = useChatStore()
    store.deleteAgent('herr-streng')
    expect(store.agents.has('herr-streng')).toBe(true)
  })

  it('switchAgent changes active agent', () => {
    const store = useChatStore()
    store.switchAgent('freundin-lisa')
    expect(store.activeAgentId).toBe('freundin-lisa')
  })

  it('addMistake adds to agent mistake log', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', {
      mistake: 'Ich gehe zu Schule',
      correction: 'Ich gehe zur Schule',
      rule: 'Dative with "zu"',
      category: 'preposition',
    })
    const memory = store.agentMemories.get('herr-streng')
    expect(memory!.mistakeLog).toHaveLength(1)
    expect(memory!.mistakeLog[0].correction).toBe('Ich gehe zur Schule')
  })

  it('getAgentMistakes returns mistakes for specific agent', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', {
      mistake: 'error',
      correction: 'correct',
      rule: 'grammar rule',
    })
    const mistakes = store.getAgentMistakes('herr-streng')
    expect(mistakes).toHaveLength(1)
  })

  it('clearAgentMemory resets history but keeps persona', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', {
      mistake: 'error',
      correction: 'correct',
      rule: 'rule',
    })
    store.clearAgentMemory('herr-streng')
    const memory = store.agentMemories.get('herr-streng')
    expect(memory!.conversationHistory).toHaveLength(0)
    expect(memory!.mistakeLog).toHaveLength(0)
    const agent = store.agents.get('herr-streng')
    expect(agent!.persona).toBeTruthy()
  })

  it('sendMessage appends to agent history', async () => {
    const store = useChatStore()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        body: (() => {
          const encoder = new TextEncoder()
          return new ReadableStream({
            start(controller) {
              controller.enqueue(
                encoder.encode('data: {"choices":[{"delta":{"content":"Hallo!"},"index":0}]}\n\n'),
              )
              controller.enqueue(encoder.encode('data: [DONE]\n\n'))
              controller.close()
            },
          })
        })(),
      }),
    )

    const tokens: string[] = []
    await store.sendMessage('herr-streng', 'Hallo!', (token) => tokens.push(token))

    const memory = store.agentMemories.get('herr-streng')
    expect(memory!.conversationHistory.length).toBeGreaterThan(0)
  })
})
