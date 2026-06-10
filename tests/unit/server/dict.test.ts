import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { handleDict } from '../../../server/routes/dict'

function makeRequest(query: string): Request {
  return new Request(`http://localhost/api/dict?${query}`, { method: 'GET' })
}

function htmlOk(body: string): Response {
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/html' } })
}

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('handleDict — validation', () => {
  it('returns 400 when ?s= missing', async () => {
    const res = await handleDict(makeRequest(''))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/required/i)
  })

  it('returns 400 when query > 100 chars', async () => {
    const res = await handleDict(makeRequest(`s=${'a'.repeat(101)}`))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/too long/i)
  })
})

describe('handleDict — upstream errors', () => {
  it('returns 502 for non-ok upstream', async () => {
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(new Response('nope', { status: 500 })))
    const res = await handleDict(makeRequest('s=fehlerwort'))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/500/)
  })

  it('returns 504 on AbortError', async () => {
    const abortErr = new Error('aborted')
    abortErr.name = 'AbortError'
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockRejectedValue(abortErr))
    const res = await handleDict(makeRequest('s=timeoutwort'))
    expect(res.status).toBe(504)
    const data = await res.json()
    expect(data.error).toMatch(/timed out/i)
  })

  it('returns 502 when unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockRejectedValue(new Error('ECONNREFUSED')))
    const res = await handleDict(makeRequest('s=unreachablewort'))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/unreachable/i)
  })
})

describe('handleDict — HTML parsing + cache', () => {
  it('extracts meanings, dedupes, caps at MAX_MEANINGS, skips header slot, decodes entities', async () => {
    // Index 0 is the header slot (skipped). Provide a dup pair and >5 entries to test cap.
    const c1 = [
      '', // header
      'water',
      'water', // dup pair with german[1] -> deduped
      'sea &amp; ocean', // entity decode
      'lake',
      'river',
      'pond',
      'stream', // 7 entries beyond header; cap is 5
    ]
    const c2 = [
      '',
      'Wasser',
      'Wasser', // dup of [1]
      'Meer',
      'See',
      'Fluss',
      'Teich',
      'Bach',
    ]
    const ids = [0, 11, 11, 22, 33, 44, 55, 66]
    const html = `
      <html><body>
      var c1Arr = new Array(${c1.map((s) => `"${s}"`).join(',')});
      var c2Arr = new Array(${c2.map((s) => `"${s}"`).join(',')});
      var idArr = new Array(${ids.join(',')});
      </body></html>
    `
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(htmlOk(html))
    vi.stubGlobal('fetch', fetchMock)

    const res = await handleDict(makeRequest('s=Wasser'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.word).toBe('Wasser')
    expect(data.sourceUrl).toContain('dict.cc')
    // 5 unique meanings (cap), dup removed
    expect(data.meanings).toHaveLength(5)
    expect(data.meanings[0]).toEqual({ german: 'Wasser', english: 'water', audioId: 11 })
    expect(data.meanings[1]).toEqual({ german: 'Meer', english: 'sea & ocean', audioId: 22 })

    // Second call hits the cache → fetch NOT called again.
    fetchMock.mockClear()
    const res2 = await handleDict(makeRequest('s=Wasser'))
    expect(res2.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
    const data2 = await res2.json()
    expect(data2.meanings).toHaveLength(5)
  })

  it('returns empty meanings when arrays absent', async () => {
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(htmlOk('<html>no arrays here</html>')))
    const res = await handleDict(makeRequest('s=leerwort'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.meanings).toEqual([])
  })

  it('skips entries with empty german or english slots', async () => {
    const html = `
      var c1Arr = new Array("","","valid");
      var c2Arr = new Array("","Wort1","Wort2");
      var idArr = new Array(0,1,2);
    `
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(htmlOk(html)))
    const res = await handleDict(makeRequest('s=skipwort'))
    const data = await res.json()
    // index 1 has empty english → skipped; index 2 valid
    expect(data.meanings).toEqual([{ german: 'Wort2', english: 'valid', audioId: 2 }])
  })
})
