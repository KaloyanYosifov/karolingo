import { describe, it, expect, vi, beforeEach } from 'vitest'
import { handleExtractText } from '../../../server/routes/extractText'

function makeRequest(body: unknown): Request {
  return new Request('http://localhost/api/extract-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const validExtractionResult = {
  words: [{ german: 'gehen', english: 'to go', partOfSpeech: 'verb', exampleSentence: 'Ich gehe.', exampleTranslation: 'I go.', category: 'daily-life' }],
  sentences: [{ english: 'I go home.', german: 'Ich gehe nach Hause.', grammarFocus: 'separable verbs' }],
  phrases: [{ german: 'Na ja', literalTranslation: 'Well yes', meaning: 'So-so', usageContext: 'Casual', category: 'reactions' }],
}

function mockLLMSuccess(data = validExtractionResult) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify(data) } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ),
  )
}

describe('handleExtractText', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns 400 for missing text', async () => {
    const req = makeRequest({})
    const res = await handleExtractText(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/text/i)
  })

  it('returns 200 with extracted words/sentences/phrases', async () => {
    mockLLMSuccess()
    const req = makeRequest({ text: 'Ich gehe heute in die Schule.' })
    const res = await handleExtractText(req)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveProperty('words')
    expect(data).toHaveProperty('sentences')
    expect(data).toHaveProperty('phrases')
  })

  it('returns 502 when LLM is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))
    const req = makeRequest({ text: 'Some German text here.' })
    const res = await handleExtractText(req)
    expect(res.status).toBe(502)
  })

  it('retries once on malformed JSON and returns 422 if still malformed', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'not valid json at all' } }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'still not json' } }] }),
          { status: 200 },
        ),
      )
    const req = makeRequest({ text: 'Some text.' })
    const res = await handleExtractText(req)
    expect(res.status).toBe(422)
  })
})
