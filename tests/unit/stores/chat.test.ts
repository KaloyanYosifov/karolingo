import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import type { CorrectionPayload } from '@/types'
import { chatCompletion, chatCompletionText, analyzeCorrections } from '@/services/llm'
import { apiPersist } from '@/services/api'
import { useChatStore } from '@/stores/chat'
import { useSettingsStore } from '@/stores/settings'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

vi.mock('@/services/llm', () => ({
  chatCompletion: vi.fn<(...args: any[]) => any>(),
  chatCompletionText: vi.fn<(...args: any[]) => any>(),
  analyzeCorrections: vi.fn<(...args: any[]) => any>(),
}))

const mockedChatCompletion = vi.mocked(chatCompletion)
const mockedChatCompletionText = vi.mocked(chatCompletionText)
const mockedAnalyzeCorrections = vi.mocked(analyzeCorrections)
const mockedApiPersist = vi.mocked(apiPersist)

// Build an async generator that yields the given tokens.
function streamOf(...tokens: string[]) {
  return (async function* () {
    for (const t of tokens) yield t
  })()
}

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('chatStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    // Default: streaming yields a reply.
    mockedChatCompletion.mockImplementation(() => streamOf('Hallo', '!'))
    mockedChatCompletionText.mockResolvedValue('a short summary')
    mockedAnalyzeCorrections.mockResolvedValue(null)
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

  it('deleteAgent is a no-op for unknown ids', () => {
    const store = useChatStore()
    const before = store.agents.size
    store.deleteAgent('does-not-exist')
    expect(store.agents.size).toBe(before)
  })

  it('switchAgent changes active agent', () => {
    const store = useChatStore()
    store.switchAgent('freundin-lisa')
    expect(store.activeAgentId).toBe('freundin-lisa')
  })

  it('switchAgent ignores invalid agent ids', () => {
    const store = useChatStore()
    store.switchAgent('nope')
    expect(store.activeAgentId).toBe('herr-streng')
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

  it('addMistake persists with agentName in payload', () => {
    const store = useChatStore()
    mockedApiPersist.mockClear()
    store.addMistake('herr-streng', {
      mistake: 'x', correction: 'y', rule: 'z', category: 'grammar',
    })
    const call = mockedApiPersist.mock.calls.find((c) => c[0] === '/api/mistakes')
    expect(call).toBeDefined()
    const agentName = store.agents.get('herr-streng')!.name
    expect((call![1] as { agentName?: string }).agentName).toBe(agentName)
  })

  it('addMistake caps the mistake log at 100 entries', () => {
    const store = useChatStore()
    for (let i = 0; i < 120; i++) {
      store.addMistake('herr-streng', {
        mistake: `m${i}`, correction: `c${i}`, rule: 'r', category: 'grammar',
      })
    }
    const memory = store.agentMemories.get('herr-streng')!
    expect(memory.mistakeLog).toHaveLength(100)
    // Oldest entries were dropped.
    expect(memory.mistakeLog[memory.mistakeLog.length - 1].mistake).toBe('m119')
  })

  it('addMistake is a no-op for unknown agent', () => {
    const store = useChatStore()
    expect(() =>
      store.addMistake('ghost', { mistake: 'x', correction: 'y', rule: 'z', category: 'grammar' }),
    ).not.toThrow()
  })

  it('getAgentMistakes returns mistakes for specific agent', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', { mistake: 'error', correction: 'correct', rule: 'grammar rule' })
    expect(store.getAgentMistakes('herr-streng')).toHaveLength(1)
  })

  it('getAgentMistakes returns empty array for unknown agent', () => {
    const store = useChatStore()
    expect(store.getAgentMistakes('ghost')).toEqual([])
  })

  it('clearAgentMemory resets history but keeps persona', () => {
    const store = useChatStore()
    store.addMistake('herr-streng', { mistake: 'error', correction: 'correct', rule: 'rule' })
    store.clearAgentMemory('herr-streng')
    const memory = store.agentMemories.get('herr-streng')
    expect(memory!.conversationHistory).toHaveLength(0)
    expect(memory!.mistakeLog).toHaveLength(0)
    expect(memory!.totalMessages).toBe(0)
    expect(store.agents.get('herr-streng')!.persona).toBeTruthy()
  })

  it('clearAgentMemory is a no-op for unknown agent', () => {
    const store = useChatStore()
    expect(() => store.clearAgentMemory('ghost')).not.toThrow()
  })

  it('insertCorrectedMessage appends a resolved corrected message', () => {
    const store = useChatStore()
    store.insertCorrectedMessage('herr-streng', 'Ich gehe zur Schule')
    const memory = store.agentMemories.get('herr-streng')!
    expect(memory.conversationHistory).toHaveLength(1)
    expect(memory.conversationHistory[0].content).toBe('[Corrected] Ich gehe zur Schule')
    expect(memory.totalMessages).toBe(1)
  })

  it('insertCorrectedMessage is a no-op for unknown agent', () => {
    const store = useChatStore()
    expect(() => store.insertCorrectedMessage('ghost', 'x')).not.toThrow()
  })

  it('sendMessage appends assistant reply to history', async () => {
    const store = useChatStore()
    const tokens: string[] = []
    await store.sendMessage('herr-streng', 'Hallo!', (t) => tokens.push(t))
    expect(tokens.join('')).toBe('Hallo!')
    const memory = store.agentMemories.get('herr-streng')!
    expect(memory.conversationHistory).toHaveLength(2)
    expect(memory.conversationHistory[1].role).toBe('assistant')
    expect(memory.conversationHistory[1].content).toBe('Hallo!')
  })

  it('sendMessage is a no-op for unknown agent', async () => {
    const store = useChatStore()
    await store.sendMessage('ghost', 'hi', () => {})
    expect(mockedChatCompletion).not.toHaveBeenCalled()
  })

  it('sendMessage with corrections disabled marks message failed and skips corrections', async () => {
    const store = useChatStore()
    const settings = useSettingsStore()
    settings.correctionsEnabled = false
    await store.sendMessage('herr-streng', 'Hallo!', () => {})
    await flush()
    const memory = store.agentMemories.get('herr-streng')!
    const userMsg = memory.conversationHistory[0] as { correctionsStatus?: string }
    expect(userMsg.correctionsStatus).toBe('failed')
    expect(mockedAnalyzeCorrections).not.toHaveBeenCalled()
  })

  it('sendMessage emits an unavailable token when streaming throws', async () => {
    const store = useChatStore()
    mockedChatCompletion.mockImplementation(() => {
      return (async function* () {
        throw new Error('LLM down')
        // eslint-disable-next-line no-unreachable
        yield ''
      })()
    })
    const tokens: string[] = []
    await store.sendMessage('herr-streng', 'Hallo!', (t) => tokens.push(t))
    expect(tokens.join('')).toContain('[AI unavailable')
    // No assistant reply got pushed (replyContent empty).
    const memory = store.agentMemories.get('herr-streng')!
    expect(memory.conversationHistory).toHaveLength(1)
  })

  it('sendMessage with corrections enabled records corrections and mistakes', async () => {
    const store = useChatStore()
    const settings = useSettingsStore()
    settings.correctionsEnabled = true
    const payload: CorrectionPayload = {
      hasErrors: true,
      overallFeedback: 'one mistake',
      errors: [
        {
          original: 'zu Schule',
          corrected: 'zur Schule',
          explanation: 'dative',
          category: 'grammar',
          startIndex: 0,
          endIndex: 9,
        },
      ],
    }
    mockedAnalyzeCorrections.mockResolvedValue(payload)
    await store.sendMessage('herr-streng', 'Ich gehe zu Schule', () => {})
    await flush()
    const memory = store.agentMemories.get('herr-streng')!
    const userMsg = memory.conversationHistory[0] as { correctionsStatus?: string; corrections?: CorrectionPayload }
    expect(userMsg.correctionsStatus).toBe('resolved')
    expect(userMsg.corrections!.errors).toHaveLength(1)
    // The error became a logged mistake (autoGenerate path also runs).
    expect(memory.mistakeLog.length).toBeGreaterThanOrEqual(1)
  })

  it('sendMessage with corrections enabled but null payload marks message failed', async () => {
    const store = useChatStore()
    const settings = useSettingsStore()
    settings.correctionsEnabled = true
    mockedAnalyzeCorrections.mockResolvedValue(null)
    await store.sendMessage('herr-streng', 'Hallo', () => {})
    await flush()
    const memory = store.agentMemories.get('herr-streng')!
    const userMsg = memory.conversationHistory[0] as { correctionsStatus?: string }
    expect(userMsg.correctionsStatus).toBe('failed')
  })

  it('summarizeHistory triggers at SUMMARY_TRIGGER, folds previous summary, and replaces history', async () => {
    const store = useChatStore()
    const settings = useSettingsStore()
    settings.correctionsEnabled = false
    const memory = store.agentMemories.get('herr-streng')!
    // Pre-fill with 39 messages so the next sendMessage pushes user+assistant
    // crossing the 40-message trigger.
    for (let i = 0; i < 39; i++) {
      memory.conversationHistory.push({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `msg ${i}`,
        timestamp: new Date().toISOString(),
      })
    }
    mockedChatCompletionText.mockResolvedValue('NEW SUMMARY')
    await store.sendMessage('herr-streng', 'one more', () => {})
    await flush()
    expect(mockedChatCompletionText).toHaveBeenCalled()
    expect(memory.summary).toBe('NEW SUMMARY')
    // History was trimmed by 20 (slice(20)).
    expect(memory.conversationHistory.length).toBeLessThan(41)

    // Second round folds the previous summary into the prompt.
    mockedChatCompletionText.mockClear()
    mockedChatCompletionText.mockResolvedValue('SUMMARY 2')
    for (let i = 0; i < 40; i++) {
      memory.conversationHistory.push({
        role: 'user', content: `again ${i}`, timestamp: new Date().toISOString(),
      })
    }
    await store.sendMessage('herr-streng', 'trigger again', () => {})
    await flush()
    const promptArg = mockedChatCompletionText.mock.calls[0][0]
    const userPrompt = promptArg.find((m) => m.role === 'user')!.content
    expect(userPrompt).toContain('Previous summary:')
    expect(memory.summary).toBe('SUMMARY 2')
  })

  it('summarizeHistory swallows errors (best-effort)', async () => {
    const store = useChatStore()
    const settings = useSettingsStore()
    settings.correctionsEnabled = false
    const memory = store.agentMemories.get('herr-streng')!
    for (let i = 0; i < 39; i++) {
      memory.conversationHistory.push({
        role: 'user', content: `m ${i}`, timestamp: new Date().toISOString(),
      })
    }
    mockedChatCompletionText.mockRejectedValue(new Error('summary failed'))
    await expect(store.sendMessage('herr-streng', 'x', () => {})).resolves.toBeUndefined()
    await flush()
    // Summary unchanged (still empty) since the call rejected.
    expect(memory.summary).toBe('')
  })
})
