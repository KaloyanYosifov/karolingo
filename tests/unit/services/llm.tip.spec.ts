import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pronunciationTip, judgeSynonyms } from '@/services/llm'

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

describe('judgeSynonyms', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('returns one boolean per pair and includes the pairs in the prompt', async () => {
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseStream('[true, true]'),
    })
    vi.stubGlobal('fetch', fetchMock)

    const verdicts = await judgeSynonyms('Die Besprechung dauert eine Stunde', 'Das Meeting dauert eine Stunde', [
      { target: 'Die', spoken: 'Das' },
      { target: 'Besprechung', spoken: 'Meeting' },
    ])
    expect(verdicts).toEqual([true, true])

    const userMsg = JSON.parse(fetchMock.mock.calls[0][1].body).messages.find(
      (m: { role: string }) => m.role === 'user',
    ).content
    expect(userMsg).toContain('Besprechung')
    expect(userMsg).toContain('Meeting')
  })

  it('short-circuits with no pairs and never calls the model', async () => {
    const fetchMock = vi.fn<(...args: any[]) => any>()
    vi.stubGlobal('fetch', fetchMock)
    expect(await judgeSynonyms('x', 'x', [])).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns all-false when the response is not a JSON array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        body: sseStream('I think the first one is fine'),
      }),
    )
    const verdicts = await judgeSynonyms('Die Besprechung', 'Das Meeting', [
      { target: 'Die', spoken: 'Das' },
      { target: 'Besprechung', spoken: 'Meeting' },
    ])
    expect(verdicts).toEqual([false, false])
  })
})
