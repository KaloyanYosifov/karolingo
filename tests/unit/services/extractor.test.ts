import { describe, it, expect, vi, beforeEach } from 'vitest'
import { extractFromUrl, extractFromText } from '@/services/extractor'

describe('extractor service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('extractFromUrl calls /api/extract and returns content', async () => {
    const mockContent = { title: 'Test', content: 'Article text', excerpt: 'Short' }
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(mockContent), { status: 200 }),
    )
    const result = await extractFromUrl('https://example.com')
    expect(result).toEqual(mockContent)
    expect((fetch as ReturnType<typeof vi.spyOn>).mock.calls[0][0]).toContain('/api/extract')
  })

  it('extractFromText calls /api/extract-text and returns typed data', async () => {
    const mockData = {
      words: [{ german: 'gehen', english: 'to go', partOfSpeech: 'verb', exampleSentence: 'Ich gehe.', exampleTranslation: 'I go.', category: 'daily-life' }],
      sentences: [],
      phrases: [],
    }
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(mockData), { status: 200 }),
    )
    const result = await extractFromText('German text here')
    expect(result.words).toHaveLength(1)
    expect(result.words[0].german).toBe('gehen')
  })

  it('extractFromUrl throws on network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'))
    await expect(extractFromUrl('https://bad-url.com')).rejects.toThrow()
  })

  it('extractFromText throws on server error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'LLM failed' }), { status: 502 }),
    )
    await expect(extractFromText('some text')).rejects.toThrow()
  })
})
