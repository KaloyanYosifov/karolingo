import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pronunciationTip } from '@/services/llm'

function sseStream(content: string): ReadableStream {
  const encoder = new TextEncoder()
  const chunks = [
    `data: {"choices":[{"delta":{"content":${JSON.stringify(content)}},"index":0}]}\n\n`,
    'data: [DONE]\n\n',
  ]
  let i = 0
  return new ReadableStream({
    pull(controller) {
      if (i < chunks.length) controller.enqueue(encoder.encode(chunks[i++]))
      else controller.close()
    },
  })
}

describe('pronunciationTip', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('builds a prompt from target/transcript/troubleWords and returns a trimmed tip', async () => {
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseStream('  Practise your ü sound.  '),
    })
    vi.stubGlobal('fetch', fetchMock)

    const tip = await pronunciationTip('Ich hätte gern', 'Ich hatte gern', ['hätte'])
    expect(tip).toBe('Practise your ü sound.')

    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    const userMsg = body.messages.find((m: { role: string }) => m.role === 'user').content
    expect(userMsg).toContain('Ich hätte gern')
    expect(userMsg).toContain('Ich hatte gern')
    expect(userMsg).toContain('hätte')
  })

  it('strips a leaked <think> block from the tip', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        body: sseStream('<think> </think> Focus on the rounded ü sound.'),
      }),
    )
    const tip = await pronunciationTip('Ihre', 'Ire', ['Ihre'])
    expect(tip).toBe('Focus on the rounded ü sound.')
    expect(tip).not.toContain('<think>')
  })
})
