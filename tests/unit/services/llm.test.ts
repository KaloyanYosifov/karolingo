import { describe, it, expect, vi, beforeEach } from 'vitest'
import { chatCompletion } from '@/services/llm'

describe('LLM client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns async iterable for streaming response', async () => {
    const encoder = new TextEncoder()
    const chunks = [
      'data: {"choices":[{"delta":{"content":"Hello"},"index":0}]}\n\n',
      'data: [DONE]\n\n',
    ]
    let chunkIndex = 0

    const mockStream = new ReadableStream({
      pull(controller) {
        if (chunkIndex < chunks.length) {
          controller.enqueue(encoder.encode(chunks[chunkIndex++]))
        } else {
          controller.close()
        }
      },
    })

    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        body: mockStream,
      }),
    )

    const messages = [{ role: 'user' as const, content: 'Hello' }]
    const result = chatCompletion(messages, { stream: true })

    const tokens: string[] = []
    for await (const token of result) {
      tokens.push(token)
    }

    expect(tokens).toContain('Hello')
  })

  it('returns string for non-streaming response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: 'Hallo!' }, finish_reason: 'stop' }],
        }),
        body: null,
      }),
    )

    const messages = [{ role: 'user' as const, content: 'Hello' }]
    const result = chatCompletion(messages, { stream: false })

    const tokens: string[] = []
    for await (const token of result) {
      tokens.push(token)
    }

    expect(tokens.join('')).toBe('Hallo!')
  })

  it('throws on 502 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ error: 'LLM unreachable' }),
      }),
    )

    const messages = [{ role: 'user' as const, content: 'Hello' }]
    const result = chatCompletion(messages, { stream: false })

    await expect(async () => {
      for await (const _ of result) {
      }
    }).rejects.toThrow()
  })

  it('throws on 504 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: false,
        status: 504,
        json: async () => ({ error: 'Gateway timeout' }),
      }),
    )

    const messages = [{ role: 'user' as const, content: 'Hello' }]
    const result = chatCompletion(messages, { stream: false })

    await expect(async () => {
      for await (const _ of result) {
      }
    }).rejects.toThrow()
  })

  it('parses streaming SSE chunks correctly', async () => {
    const encoder = new TextEncoder()
    const chunks = [
      'data: {"choices":[{"delta":{"content":"Ich "},"index":0}]}\n\n',
      'data: {"choices":[{"delta":{"content":"lerne"},"index":0}]}\n\n',
      'data: {"choices":[{"delta":{"content":" Deutsch"},"index":0}]}\n\n',
      'data: [DONE]\n\n',
    ]
    let i = 0

    const mockStream = new ReadableStream({
      pull(controller) {
        if (i < chunks.length) {
          controller.enqueue(encoder.encode(chunks[i++]))
        } else {
          controller.close()
        }
      },
    })

    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({ ok: true, status: 200, body: mockStream }),
    )

    const result = chatCompletion([{ role: 'user', content: 'Hi' }], { stream: true })
    const tokens: string[] = []
    for await (const t of result) tokens.push(t)

    expect(tokens.join('')).toBe('Ich lerne Deutsch')
  })
})
