import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { handleChat } from '../../../server/routes/chat'

function makeRequest(body: unknown, raw = false): Request {
  return new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('handleChat', () => {
  it('returns 400 for invalid JSON', async () => {
    const res = await handleChat(makeRequest('{ not json', true))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/invalid json/i)
  })

  it('returns 400 when messages array missing', async () => {
    const res = await handleChat(makeRequest({ foo: 'bar' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/messages/i)
  })

  it('returns 400 when messages is not an array', async () => {
    const res = await handleChat(makeRequest({ messages: 'nope' }))
    expect(res.status).toBe(400)
  })

  it('forwards upstream status, content-type and streams body on success', async () => {
    const upstream = new Response('hello-stream', {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    })
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(upstream)
    vi.stubGlobal('fetch', fetchMock)

    const res = await handleChat(makeRequest({ messages: [{ role: 'user', content: 'hi' }] }))
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/event-stream')
    expect(await res.text()).toBe('hello-stream')
  })

  it('falls back to application/json when upstream has no content-type', async () => {
    // A null body Response carries no auto Content-Type header.
    const upstream = new Response(null, { status: 201 })
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(upstream))
    const res = await handleChat(makeRequest({ messages: [] }))
    expect(res.headers.get('Content-Type')).toBe('application/json')
  })

  it('clamps temperature/max_tokens defaults and caps max_tokens', async () => {
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    // No temperature/max_tokens → defaults; oversized max_tokens is capped.
    await handleChat(makeRequest({ messages: [], max_tokens: 999999 }))
    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sentBody.temperature).toBe(0.7)
    expect(sentBody.max_tokens).toBe(16384)
    expect(sentBody.stream).toBe(false)
  })

  it('honors provided temperature/max_tokens/stream', async () => {
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await handleChat(makeRequest({ messages: [], temperature: 0.2, max_tokens: 100, stream: true }))
    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sentBody.temperature).toBe(0.2)
    expect(sentBody.max_tokens).toBe(100)
    expect(sentBody.stream).toBe(true)
  })

  it('returns 504 on upstream AbortError', async () => {
    const abortErr = new Error('aborted')
    abortErr.name = 'AbortError'
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockRejectedValue(abortErr))
    const res = await handleChat(makeRequest({ messages: [] }))
    expect(res.status).toBe(504)
    const data = await res.json()
    expect(data.error).toMatch(/timeout/i)
  })

  it('returns 502 on other fetch errors', async () => {
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockRejectedValue(new Error('ECONNREFUSED')))
    const res = await handleChat(makeRequest({ messages: [] }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/unreachable/i)
  })
})
