import { describe, it, expect, vi, beforeEach } from 'vitest'
import { analyzeCorrections } from '@/services/llm'

function mockFetch(responseText: string, ok = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn<(...args: any[]) => any>().mockResolvedValue({
      ok,
      status: ok ? 200 : 502,
      json: async () => ({
        choices: [{ message: { role: 'assistant', content: responseText } }],
      }),
      body: null,
    }),
  )
}

describe('analyzeCorrections', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns a CorrectionPayload with errors for an incorrect sentence', async () => {
    const payload = {
      errors: [
        {
          original: 'ein Hunger',
          corrected: 'einen Hunger',
          explanation: 'Hunger is masculine; accusative requires einen.',
          category: 'grammar',
          startIndex: 8,
          endIndex: 18,
        },
      ],
      hasErrors: true,
      overallFeedback: 'Almost right!',
    }
    mockFetch(JSON.stringify(payload))

    const result = await analyzeCorrections('Ich habe ein Hunger.')
    expect(result).not.toBeNull()
    expect(result!.hasErrors).toBe(true)
    expect(result!.errors).toHaveLength(1)
    expect(result!.errors[0]?.original).toBe('ein Hunger')
    expect(result!.errors[0]?.corrected).toBe('einen Hunger')
    expect(result!.errors[0]?.category).toBe('grammar')
  })

  it('returns empty errors for a correct sentence', async () => {
    const payload = {
      errors: [],
      hasErrors: false,
      overallFeedback: 'Perfekt!',
    }
    mockFetch(JSON.stringify(payload))

    const result = await analyzeCorrections('Ich lerne Deutsch seit zwei Jahren.')
    expect(result).not.toBeNull()
    expect(result!.hasErrors).toBe(false)
    expect(result!.errors).toHaveLength(0)
    expect(result!.overallFeedback).toBe('Perfekt!')
  })

  it('returns null when LLM returns invalid JSON (after retry)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<(...args: any[]) => any>().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: 'Sorry, I cannot help.' } }],
        }),
        body: null,
      }),
    )

    const result = await analyzeCorrections('test')
    expect(result).toBeNull()
  })

  it('retries once on JSON parse failure then returns null', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: 'not json' } }],
        }),
        body: null,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: 'still not json' } }],
        }),
        body: null,
      })
    vi.stubGlobal('fetch', fetchMock)

    const result = await analyzeCorrections('test')
    expect(result).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries and succeeds on second attempt', async () => {
    const payload = { errors: [], hasErrors: false, overallFeedback: 'Good.' }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: 'not json' } }],
        }),
        body: null,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: JSON.stringify(payload) } }],
        }),
        body: null,
      })
    vi.stubGlobal('fetch', fetchMock)

    const result = await analyzeCorrections('test')
    expect(result).not.toBeNull()
    expect(result!.hasErrors).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('discards error entries with invalid offsets', async () => {
    const payload = {
      errors: [
        {
          original: 'foo',
          corrected: 'bar',
          explanation: 'test',
          category: 'grammar',
          startIndex: -1,
          endIndex: 3,
        },
        {
          original: 'valid',
          corrected: 'correct',
          explanation: 'test',
          category: 'vocabulary',
          startIndex: 0,
          endIndex: 5,
        },
      ],
      hasErrors: true,
      overallFeedback: 'Try again.',
    }
    mockFetch(JSON.stringify(payload))

    const result = await analyzeCorrections('valid sentence here')
    expect(result).not.toBeNull()
    expect(result!.errors).toHaveLength(1)
    expect(result!.errors[0]?.original).toBe('valid')
  })

  it('returns null when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn<(...args: any[]) => any>().mockRejectedValue(new Error('Network error')))
    const result = await analyzeCorrections('test')
    expect(result).toBeNull()
  })
})
