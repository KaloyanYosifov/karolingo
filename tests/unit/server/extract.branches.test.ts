import { describe, it, expect, vi, beforeEach } from 'vitest'
import { handleExtract } from '../../../server/routes/extract'

const { lookup } = vi.hoisted(() => ({
  lookup: vi.fn<(host: string) => Promise<{ address: string; family: number }[]>>(async (host) => {
    const private4: Record<string, string> = {
      localhost: '127.0.0.1',
      'metadata.google.internal': '169.254.169.254',
      'internal.example': '10.43.0.10',
    }
    return [{ address: private4[host] ?? '93.184.216.34', family: 4 }]
  }),
}))
vi.mock('node:dns', () => ({ default: { promises: { lookup } }, promises: { lookup } }))
import { EXTRACT_MAX_BODY_BYTES } from '../../../server/config'

function makeRequest(body: unknown): Request {
  return new Request('http://localhost/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('handleExtract — additional branches', () => {
  it('returns 403 for blocked localhost host', async () => {
    const res = await handleExtract(makeRequest({ url: 'http://localhost/secret' }))
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/internal\/private/i)
  })

  it('returns 403 for blocked private 192.168.x host', async () => {
    const res = await handleExtract(makeRequest({ url: 'http://192.168.1.5/x' }))
    expect(res.status).toBe(403)
  })

  it('returns 403 for cloud metadata host', async () => {
    const res = await handleExtract(makeRequest({ url: 'http://metadata.google.internal/' }))
    expect(res.status).toBe(403)
  })

  it('returns 403 without a request when the name resolves to a private address', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await handleExtract(makeRequest({ url: 'http://internal.example/admin' }))
    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.error).toMatch(/internal\/private/i)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns 403 when a public page redirects to a private address', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { Location: 'http://internal.example/' } }),
    )
    const res = await handleExtract(makeRequest({ url: 'https://example.com/r' }))
    expect(res.status).toBe(403)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('returns 400 for invalid JSON body', async () => {
    const req = new Request('http://localhost/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ broken',
    })
    const res = await handleExtract(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/invalid json/i)
  })

  it('returns 502 for non-ok upstream status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('not found', { status: 404 }),
    )
    const res = await handleExtract(makeRequest({ url: 'https://example.com/x' }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/returned 404/)
  })

  it('returns 502 when content-length header exceeds max', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('small', {
        status: 200,
        headers: { 'content-length': String(EXTRACT_MAX_BODY_BYTES + 1) },
      }),
    )
    const res = await handleExtract(makeRequest({ url: 'https://example.com/big' }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/too large/i)
  })

  it('returns 502 when html body length exceeds max', async () => {
    const huge = 'a'.repeat(EXTRACT_MAX_BODY_BYTES + 1)
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(huge, { status: 200, headers: { 'Content-Type': 'text/html' } }),
    )
    const res = await handleExtract(makeRequest({ url: 'https://example.com/huge' }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/too large/i)
  })

  it('returns 502 on AbortError (timeout)', async () => {
    const abortErr = new Error('aborted')
    abortErr.name = 'AbortError'
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(abortErr)
    const res = await handleExtract(makeRequest({ url: 'https://example.com/slow' }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/timeout/i)
  })

  it('returns 422 when content is not extractable', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html><body></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    )
    const res = await handleExtract(makeRequest({ url: 'https://example.com/empty' }))
    expect(res.status).toBe(422)
    const data = await res.json()
    expect(data.error).toMatch(/could not extract/i)
  })
})
