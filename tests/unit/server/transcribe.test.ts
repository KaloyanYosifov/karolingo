import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { unlink } = vi.hoisted(() => ({ unlink: vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined) }))
vi.mock('node:fs/promises', () => ({ unlink, default: { unlink } }))

import { handleTranscribe } from '../../../server/routes/transcribe'

// undici/jsdom's Request.formData() does not preserve `instanceof File`, so we
// build a minimal Request-like object and control formData() directly. The
// route only reads .headers.get('content-type') and calls .formData().
function makeReq(opts: {
  contentType?: string
  formData?: () => Promise<FormData> | FormData
}): Request {
  return {
    headers: { get: (k: string) => (k.toLowerCase() === 'content-type' ? opts.contentType ?? '' : null) },
    formData: opts.formData ?? (async () => new FormData()),
  } as unknown as Request
}

function multipartReq(fields: Record<string, File | string>): Request {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v as any)
  return makeReq({ contentType: 'multipart/form-data; boundary=x', formData: () => form })
}

// A ReadableStream of empty stderr that `new Response(stream).text()` can read.
function emptyStream(): ReadableStream {
  return new ReadableStream({
    start(controller) {
      controller.close()
    },
  })
}

beforeEach(() => {
  unlink.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('handleTranscribe — validation', () => {
  it('returns 400 when not multipart/form-data', async () => {
    const res = await handleTranscribe(makeReq({ contentType: 'application/json' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/multipart/i)
  })

  it('returns 400 when formData parsing fails', async () => {
    const req = makeReq({
      contentType: 'multipart/form-data; boundary=x',
      formData: () => Promise.reject(new Error('bad body')),
    })
    const res = await handleTranscribe(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/parse form data/i)
  })

  it('returns 400 when audio field missing', async () => {
    const res = await handleTranscribe(multipartReq({ language: 'de' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/audio field is required/i)
  })

  it('returns 400 when audio field is not a File', async () => {
    const res = await handleTranscribe(multipartReq({ audio: 'just-a-string' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/audio field is required/i)
  })

  it('returns 400 when audio exceeds 10MB', async () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.webm', { type: 'audio/webm' })
    const res = await handleTranscribe(multipartReq({ audio: big }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/10 MB/i)
  })

  it('returns 400 for unsupported mime type', async () => {
    const file = new File([new Uint8Array(10)], 'note.txt', { type: 'text/plain' })
    const res = await handleTranscribe(multipartReq({ audio: file }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/unsupported audio type/i)
  })
})

describe('handleTranscribe — Bun-backed paths', () => {
  function stubBun(opts: { exitCode?: number; text?: string }) {
    const write = vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined)
    const proc: any = {
      stderr: emptyStream(),
      kill: vi.fn<(...args: any[]) => any>(),
      exited: Promise.resolve(opts.exitCode ?? 0),
    }
    const spawn = vi.fn<(...args: any[]) => any>(() => proc)
    const file = vi.fn<(...args: any[]) => any>(() => ({ text: () => Promise.resolve(opts.text ?? '') }))
    vi.stubGlobal('Bun', { write, spawn, file })
    return { write, spawn, file, proc }
  }

  it('happy path: returns transcribed text and cleans up temp files', async () => {
    stubBun({ exitCode: 0, text: '  Hallo Welt  ' })
    const file = new File([new Uint8Array(10)], 'a.webm', { type: 'audio/webm' })
    const res = await handleTranscribe(multipartReq({ audio: file, language: 'de' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.text).toBe('Hallo Welt')
    expect(unlink).toHaveBeenCalledTimes(2)
  })

  it('falls back to "de" for an unsupported language value', async () => {
    const { spawn } = stubBun({ exitCode: 0, text: 'x' })
    const file = new File([new Uint8Array(10)], 'a.wav', { type: 'audio/wav' })
    await handleTranscribe(multipartReq({ audio: file, language: 'klingon' }))
    const args = spawn.mock.calls[0][0]
    const langIdx = args.indexOf('--language')
    expect(args[langIdx + 1]).toBe('de')
  })

  it('returns 502 when whisper exits non-zero', async () => {
    stubBun({ exitCode: 1 })
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const file = new File([new Uint8Array(10)], 'a.mp4', { type: 'audio/mp4' })
    const res = await handleTranscribe(multipartReq({ audio: file }))
    expect(res.status).toBe(502)
    const data = await res.json()
    expect(data.error).toMatch(/transcription failed/i)
    errSpy.mockRestore()
  })

  it('returns 504 when the subprocess is killed by the timeout', async () => {
    let resolveExit!: (code: number) => void
    const exited = new Promise<number>((r) => { resolveExit = r })
    const write = vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined)
    const proc: any = {
      stderr: emptyStream(),
      kill: vi.fn<(...args: any[]) => any>(() => resolveExit(137)),
      exited,
    }
    const spawn = vi.fn<(...args: any[]) => any>(() => proc)
    const file = vi.fn<(...args: any[]) => any>(() => ({ text: () => Promise.resolve('') }))
    vi.stubGlobal('Bun', { write, spawn, file })
    // Fire the timeout callback immediately so timedOut flips and proc.kill resolves exit.
    const timerSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: any) => {
      fn()
      return 0 as any
    }) as any)

    const audio = new File([new Uint8Array(10)], 'a.ogg', { type: 'audio/ogg' })
    const res = await handleTranscribe(multipartReq({ audio }))
    expect(res.status).toBe(504)
    const data = await res.json()
    expect(data.error).toMatch(/timed out/i)
    timerSpy.mockRestore()
  })
})
