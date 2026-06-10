import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { json, jsonError, pathParts, route, fetchWithTimeout, isAbortError } from '../../../server/utils/http'

describe('http utils', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('json', () => {
    it('returns a 200 JSON response by default', async () => {
      const res = json({ hello: 'world' })
      expect(res.status).toBe(200)
      expect(res.headers.get('Content-Type')).toBe('application/json')
      expect(await res.json()).toEqual({ hello: 'world' })
    })

    it('honors a custom status', async () => {
      const res = json({ a: 1 }, 201)
      expect(res.status).toBe(201)
    })
  })

  describe('jsonError', () => {
    it('wraps a message in an error envelope', async () => {
      const res = jsonError('boom', 400)
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'boom' })
    })
  })

  describe('pathParts', () => {
    it('splits the pathname and drops empties', () => {
      const req = new Request('http://x/api/words/w-1')
      expect(pathParts(req)).toEqual(['api', 'words', 'w-1'])
    })

    it('returns an empty array for root', () => {
      const req = new Request('http://x/')
      expect(pathParts(req)).toEqual([])
    })
  })

  describe('route', () => {
    it('passes through the handler response', async () => {
      const wrapped = route('tag', async () => json({ ok: true }))
      const res = await wrapped(new Request('http://x/api/x'))
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true })
    })

    it('catches a thrown error and returns 500', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const wrapped = route('tag', async () => {
        throw new Error('kaboom')
      })
      const res = await wrapped(new Request('http://x/api/x'))
      expect(res.status).toBe(500)
      expect(await res.json()).toEqual({ error: 'Internal server error' })
      expect(spy).toHaveBeenCalled()
    })
  })

  describe('isAbortError', () => {
    it('returns true for an AbortError', () => {
      const err = new Error('aborted')
      err.name = 'AbortError'
      expect(isAbortError(err)).toBe(true)
    })

    it('returns false for other errors', () => {
      expect(isAbortError(new Error('nope'))).toBe(false)
      expect(isAbortError('not an error')).toBe(false)
    })
  })

  describe('fetchWithTimeout', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      vi.useRealTimers()
    })

    it('resolves with the fetch response on success', async () => {
      const fakeRes = new Response('ok', { status: 200 })
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(fakeRes)
      const res = await fetchWithTimeout('http://x', { method: 'GET' }, 1000)
      expect(res).toBe(fakeRes)
      // signal should have been injected
      expect(fetchSpy.mock.calls[0][1]).toHaveProperty('signal')
    })

    it('aborts and rejects when the timeout elapses', async () => {
      // fetch that rejects when its signal is aborted
      vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
        return new Promise((_resolve, reject) => {
          const signal = (init as RequestInit).signal as AbortSignal
          signal.addEventListener('abort', () => {
            const err = new Error('aborted')
            err.name = 'AbortError'
            reject(err)
          })
        })
      })
      await expect(fetchWithTimeout('http://x', { method: 'GET' }, 5)).rejects.toMatchObject({
        name: 'AbortError',
      })
    })
  })
})
