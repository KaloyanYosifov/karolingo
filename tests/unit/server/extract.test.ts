import { describe, it, expect, vi, beforeEach } from 'vitest'
import { handleExtract } from '../../../server/routes/extract'

function makeRequest(body: unknown): Request {
  return new Request('http://localhost/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('handleExtract', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns 400 for missing url', async () => {
    const req = makeRequest({})
    const res = await handleExtract(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/url/i)
  })

  it('returns 400 for invalid URL', async () => {
    const req = makeRequest({ url: 'not-a-url' })
    const res = await handleExtract(req)
    expect(res.status).toBe(400)
  })

  it('returns 400 for non-HTTP protocol', async () => {
    const req = makeRequest({ url: 'file:///etc/passwd' })
    const res = await handleExtract(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/protocol/i)
  })

  it('returns 502 when target URL is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'))
    const req = makeRequest({ url: 'https://example.com/article' })
    const res = await handleExtract(req)
    expect(res.status).toBe(502)
  })

  it('returns 200 with content for valid HTML response', async () => {
    const mockHtml = `
      <html><head><title>Test Article</title></head>
      <body><article><p>This is the main article content with plenty of text.</p></article></body>
      </html>
    `
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(mockHtml, { status: 200, headers: { 'Content-Type': 'text/html' } }),
    )
    const req = makeRequest({ url: 'https://example.com/article' })
    const res = await handleExtract(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveProperty('title')
    expect(data).toHaveProperty('content')
  })
})
