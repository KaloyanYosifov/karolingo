import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ApiError, apiGet, apiPost, apiPut, apiTranscribe } from '@/services/api'

function okJson(body: unknown) {
  return { ok: true, status: 200, json: async () => body }
}

describe('api service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('apiGet', () => {
    it('returns parsed JSON on success and uses GET without a body', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(okJson({ value: 42 }))
      vi.stubGlobal('fetch', fetchMock)

      const result = await apiGet<{ value: number }>('/api/thing')
      expect(result).toEqual({ value: 42 })
      const [path, init] = fetchMock.mock.calls[0]
      expect(path).toBe('/api/thing')
      expect(init.method).toBe('GET')
      expect(init.body).toBeUndefined()
    })
  })

  describe('apiPost', () => {
    it('sends a JSON body and returns parsed JSON', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(okJson({ ok: true }))
      vi.stubGlobal('fetch', fetchMock)

      const result = await apiPost<{ ok: boolean }>('/api/create', { a: 1 })
      expect(result).toEqual({ ok: true })
      const [, init] = fetchMock.mock.calls[0]
      expect(init.method).toBe('POST')
      expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
      expect(init.body).toBe(JSON.stringify({ a: 1 }))
    })

    it('surfaces the server error message on non-ok responses', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({ error: 'Bad input' }),
        }),
      )

      await expect(apiPost('/api/create', {})).rejects.toThrow('Bad input')
    })

    it('falls back to a generic message when the error body is invalid JSON', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => {
            throw new Error('not json')
          },
        }),
      )

      await expect(apiPost('/api/create', {})).rejects.toThrow('POST /api/create failed: 500')
    })
  })

  describe('apiPut', () => {
    it('sends a PUT with a JSON body', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(okJson({ updated: true }))
      vi.stubGlobal('fetch', fetchMock)

      const result = await apiPut<{ updated: boolean }>('/api/item/1', { name: 'x' })
      expect(result).toEqual({ updated: true })
      const [, init] = fetchMock.mock.calls[0]
      expect(init.method).toBe('PUT')
    })

    it('throws an ApiError with the HTTP status and the server message', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => ({ error: 'Version conflict', version: 3 }),
        }),
      )

      const err = await apiPut('/api/state/flashcard', {}).catch((e: unknown) => e)
      expect(err).toBeInstanceOf(ApiError)
      expect(err).toMatchObject({ status: 409, message: 'Version conflict' })
    })
  })

  describe('apiTranscribe', () => {
    it('uploads the audio blob and returns the transcribed text', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(okJson({ text: 'Hallo Welt' }))
      vi.stubGlobal('fetch', fetchMock)

      const blob = new Blob(['audio'], { type: 'audio/webm' })
      const text = await apiTranscribe(blob, 'de')
      expect(text).toBe('Hallo Welt')

      const [path, init] = fetchMock.mock.calls[0]
      expect(path).toBe('/api/transcribe')
      expect(init.method).toBe('POST')
      expect(init.body).toBeInstanceOf(FormData)
      expect((init.body as FormData).get('language')).toBe('de')
      expect((init.body as FormData).get('audio')).toBeInstanceOf(Blob)
    })

    it('omits the language field when none is provided', async () => {
      const fetchMock = vi.fn<(...args: any[]) => any>().mockResolvedValue(okJson({ text: 'x' }))
      vi.stubGlobal('fetch', fetchMock)

      const blob = new Blob(['audio'], { type: 'audio/webm' })
      await apiTranscribe(blob)
      const [, init] = fetchMock.mock.calls[0]
      expect((init.body as FormData).get('language')).toBeNull()
    })

    it('surfaces the server error on a failed transcription', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue({
          ok: false,
          status: 422,
          json: async () => ({ error: 'No audio' }),
        }),
      )

      const blob = new Blob(['audio'], { type: 'audio/webm' })
      await expect(apiTranscribe(blob)).rejects.toThrow('No audio')
    })

    it('falls back to a generic message when the error body is invalid JSON', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn<(...args: any[]) => any>().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => {
            throw new Error('not json')
          },
        }),
      )

      const blob = new Blob(['audio'], { type: 'audio/webm' })
      await expect(apiTranscribe(blob)).rejects.toThrow('Transcription failed: 500')
    })
  })
})
