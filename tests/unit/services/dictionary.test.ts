import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchDictionary } from '@/services/dictionary'

describe('dictionary service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('requests the dict endpoint with the URL-encoded word', async () => {
    const body = {
      word: 'gehen',
      sourceUrl: 'https://dict.cc/?s=gehen',
      meanings: [{ german: 'gehen', english: 'to go', audioId: 1 }],
    }
    const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue({ ok: true, status: 200, json: async () => body })
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchDictionary('über die Straße')
    expect(result).toEqual(body)
    const [path] = fetchMock.mock.calls[0]
    expect(path).toBe(`/api/dict?s=${encodeURIComponent('über die Straße')}`)
  })

  it('propagates server errors via the api layer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Not found' }),
      }),
    )

    await expect(fetchDictionary('xyz')).rejects.toThrow('Not found')
  })
})
