import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  chatCompletion,
  chatCompletionText,
  checkAnswerWithLLM,
  lookupWord,
  explainSelection,
  translateWord,
  exampleSentence,
  analyzeCorrections,
} from '@/services/llm'

/** Build a streaming SSE response from a list of content tokens. */
function streamResponse(tokens: string[], extraRawLines: string[] = []) {
  const encoder = new TextEncoder()
  const lines = [
    ...tokens.map((t) => `data: {"choices":[{"delta":{"content":${JSON.stringify(t)}},"index":0}]}\n\n`),
    ...extraRawLines,
    'data: [DONE]\n\n',
  ]
  let i = 0
  const body = new ReadableStream({
    pull(controller) {
      if (i < lines.length) controller.enqueue(encoder.encode(lines[i++]))
      else controller.close()
    },
  })
  return { ok: true, status: 200, body }
}

/** Non-streaming JSON response. */
function jsonResponse(content: string) {
  return {
    ok: true,
    status: 200,
    body: null,
    json: async () => ({ choices: [{ message: { role: 'assistant', content } }] }),
  }
}

describe('llm — additional branches', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('chatCompletion streaming edge cases', () => {
    it('skips malformed SSE chunks and non-data lines', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue(
          streamResponse(['Hallo'], [
            ': keep-alive comment\n\n',
            'data: {not valid json}\n\n',
            'data:    \n\n',
          ]),
        ),
      )

      const out: string[] = []
      for await (const t of chatCompletion([{ role: 'user', content: 'hi' }], { stream: true })) {
        out.push(t)
      }
      expect(out.join('')).toBe('Hallo')
    })
  })

  describe('chatCompletionText', () => {
    it('collects the non-streamed answer into a single string', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(jsonResponse('Guten Tag')))
      const result = await chatCompletionText([{ role: 'user', content: 'hi' }])
      expect(result).toBe('Guten Tag')
    })
  })

  describe('checkAnswerWithLLM', () => {
    it('parses a clean JSON verdict (German direction)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue(jsonResponse('{"correct": true, "explanation": "Well done"}')),
      )
      const result = await checkAnswerWithLLM('the cat', 'die Katze', 'die Katze')
      expect(result).toEqual({ correct: true, explanation: 'Well done' })
    })

    it('extracts a JSON block embedded in prose', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue(
          jsonResponse('Here is my verdict: {"correct": false, "explanation": "Wrong article"} done'),
        ),
      )
      const result = await checkAnswerWithLLM('the dog', 'der Hund', 'die Hund', true)
      expect(result.correct).toBe(false)
      expect(result.explanation).toBe('Wrong article')
    })

    it('falls back to regex when the response is not JSON and detects "correct"', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(jsonResponse('Yes that is correct.')))
      const result = await checkAnswerWithLLM('hi', 'hallo', 'hallo')
      expect(result.correct).toBe(true)
      expect(result.explanation).toBe('Yes that is correct.')
    })

    it('regex fallback treats "incorrect" as not correct', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(jsonResponse('That is incorrect.')))
      const result = await checkAnswerWithLLM('hi', 'hallo', 'tschüss')
      expect(result.correct).toBe(false)
    })

    it('defaults missing explanation to an empty string', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(jsonResponse('{"correct": true}')))
      const result = await checkAnswerWithLLM('hi', 'hallo', 'hallo')
      expect(result).toEqual({ correct: true, explanation: '' })
    })
  })

  describe('lookupWord / explainSelection', () => {
    it('lookupWord streams an entry and includes a context sentence', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse(['Meaning: to go']))
      vi.stubGlobal('fetch', fetchMock)

      const out: string[] = []
      for await (const t of lookupWord('gehen', 'Ich gehe.')) out.push(t)
      expect(out.join('')).toContain('Meaning')

      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.messages.at(-1).content).toContain('Context sentence: "Ich gehe."')
    })

    it('explainSelection omits the context line when context is blank', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse(['Meaning: idiom']))
      vi.stubGlobal('fetch', fetchMock)

      const out: string[] = []
      for await (const t of explainSelection('auf Wolke sieben', '   ')) out.push(t)
      expect(out.join('')).toContain('Meaning')

      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.messages.at(-1).content).not.toContain('Context sentence')
    })
  })

  describe('translateWord', () => {
    it('returns the first line with a trailing period stripped', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse(['to go, to walk.\nextra line'])))
      const result = await translateWord('gehen', 'Ich gehe.')
      expect(result).toBe('to go, to walk')
    })

    it('returns an empty string for an empty completion', async () => {
      vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse([''])))
      const result = await translateWord('gehen')
      expect(result).toBe('')
    })
  })

  describe('exampleSentence', () => {
    it('returns only the first line of the example', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse(['Ich gehe nach Hause. — I go home.\nignored'])),
      )
      const result = await exampleSentence('gehen', 'Ich gehe.')
      expect(result).toBe('Ich gehe nach Hause. — I go home.')
    })
  })

  describe('analyzeCorrections — context + prefill paths', () => {
    it('appends additional context to the system prompt and parses on the first attempt', async () => {
      const payload = { errors: [], hasErrors: false, overallFeedback: 'Gut.' }
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(streamResponse([JSON.stringify(payload)]))
      vi.stubGlobal('fetch', fetchMock)

      const result = await analyzeCorrections('Ich bin müde.', 'casual chat')
      expect(result).not.toBeNull()
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.messages[0].content).toContain('Additional context: casual chat')
    })

    it('retries without the prefill and feeds the prior answer back in', async () => {
      const payload = { errors: [], hasErrors: false, overallFeedback: 'Besser.' }
      const fetchMock = vi
        .fn<(...args: any[]) => any>()
        .mockResolvedValueOnce(streamResponse(['not json at all']))
        .mockResolvedValueOnce(streamResponse([JSON.stringify(payload)]))
      vi.stubGlobal('fetch', fetchMock)

      const result = await analyzeCorrections('Ich habe gegessen Brot.')
      expect(result).not.toBeNull()
      expect(fetchMock).toHaveBeenCalledTimes(2)
      const retryBody = JSON.parse(fetchMock.mock.calls[1][1].body)
      // The previous raw answer is fed back before the corrective user turn.
      expect(retryBody.messages.some((m: { content: string }) => m.content === 'not json at all')).toBe(true)
    })
  })
})
