import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useChatStore } from '@/stores/chat'
import * as llm from '@/services/llm'
import type { CorrectionPayload } from '@/types'

const correctionsPayload: CorrectionPayload = {
  errors: [
    {
      original: 'ein Hunger',
      corrected: 'einen Hunger',
      explanation: 'Masculine accusative.',
      category: 'grammar',
      startIndex: 8,
      endIndex: 18,
    },
  ],
  hasErrors: true,
  overallFeedback: 'Almost!',
}

describe('Chat corrections flow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('attaches corrections to user message after sendMessage resolves', async () => {
    const encoder = new TextEncoder()
    const chunks = [
      'data: {"choices":[{"delta":{"content":"Guten"},"index":0}]}\n\n',
      'data: [DONE]\n\n',
    ]
    let i = 0
    const mockStream = new ReadableStream({
      pull(controller) {
        if (i < chunks.length) controller.enqueue(encoder.encode(chunks[i++]))
        else controller.close()
      },
    })

    vi.spyOn(llm, 'analyzeCorrections').mockResolvedValue(correctionsPayload)

    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({ ok: true, status: 200, body: mockStream }),
    )

    const store = useChatStore()
    const tokens: string[] = []
    await store.sendMessage('herr-streng', 'Ich habe ein Hunger.', (t) => tokens.push(t))

    const memory = store.agentMemories.get('herr-streng')!
    const userMsg = memory.conversationHistory.find((m) => m.role === 'user')! as {
      corrections?: CorrectionPayload
      correctionsStatus?: string
    }

    expect(userMsg.corrections).toBeDefined()
    expect(userMsg.corrections?.hasErrors).toBe(true)
    expect(userMsg.correctionsStatus).toBe('resolved')
  })

  it('sets correctionsStatus to failed when analyzeCorrections returns null', async () => {
    const encoder = new TextEncoder()
    const chunks = ['data: [DONE]\n\n']
    let i = 0
    const mockStream = new ReadableStream({
      pull(controller) {
        if (i < chunks.length) controller.enqueue(encoder.encode(chunks[i++]))
        else controller.close()
      },
    })

    vi.spyOn(llm, 'analyzeCorrections').mockResolvedValue(null)
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({ ok: true, status: 200, body: mockStream }),
    )

    const store = useChatStore()
    await store.sendMessage('herr-streng', 'test', () => {})

    const memory = store.agentMemories.get('herr-streng')!
    const userMsg = memory.conversationHistory.find((m) => m.role === 'user')! as {
      correctionsStatus?: string
    }
    expect(userMsg.correctionsStatus).toBe('failed')
  })
})
