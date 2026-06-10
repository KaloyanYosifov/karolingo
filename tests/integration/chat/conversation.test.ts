import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useChatStore } from '@/stores/chat'

describe('Chat Conversation Flow (Integration)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  function mockStreamResponse(content: string) {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        body: (() => {
          const encoder = new TextEncoder()
          return new ReadableStream({
            start(controller) {
              controller.enqueue(
                encoder.encode(
                  `data: {"choices":[{"delta":{"content":"${content}"},"index":0}]}\n\n`,
                ),
              )
              controller.enqueue(encoder.encode('data: [DONE]\n\n'))
              controller.close()
            },
          })
        })(),
      }),
    )
  }

  it('select agent → send message → verify streaming response stored', async () => {
    const store = useChatStore()
    store.switchAgent('herr-streng')
    expect(store.activeAgentId).toBe('herr-streng')

    mockStreamResponse('Sehr gut!')
    const tokens: string[] = []
    await store.sendMessage('herr-streng', 'Hallo Herr Streng!', (t) => tokens.push(t))

    const memory = store.agentMemories.get('herr-streng')
    expect(memory!.conversationHistory.some((m) => m.role === 'user')).toBe(true)
    expect(memory!.conversationHistory.some((m) => m.role === 'assistant')).toBe(true)
  })

  it('switching agents shows separate histories', async () => {
    const store = useChatStore()

    mockStreamResponse('Hallo!')
    await store.sendMessage('herr-streng', 'Guten Morgen', () => {})

    mockStreamResponse('Hey!')
    await store.sendMessage('freundin-lisa', 'Hi Lisa', () => {})

    const strengMemory = store.agentMemories.get('herr-streng')
    const lisaMemory = store.agentMemories.get('freundin-lisa')

    expect(strengMemory!.conversationHistory).not.toEqual(lisaMemory!.conversationHistory)
  })

  it('mistake is logged when addMistake is called', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', {
      mistake: 'Ich bin kalt',
      correction: 'Mir ist kalt',
      rule: 'German uses dative for physical states',
    })

    const mistakes = store.getAgentMistakes('herr-streng')
    expect(mistakes.length).toBeGreaterThan(0)
    expect(mistakes[0].correction).toBe('Mir ist kalt')
  })

  it('creating a new agent gives it independent memory', () => {
    const store = useChatStore()
    const newAgent = store.createAgent({
      name: 'Neue Lehrerin',
      persona: 'You are a new teacher.',
    })

    expect(store.agentMemories.has(newAgent.id)).toBe(true)
    expect(store.agentMemories.get(newAgent.id)!.conversationHistory).toHaveLength(0)
  })
})
