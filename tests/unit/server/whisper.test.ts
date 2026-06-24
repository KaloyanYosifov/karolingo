import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { unlink } = vi.hoisted(() => ({
  unlink: vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined),
}))
vi.mock('node:fs/promises', () => ({ unlink, default: { unlink } }))

import { parseAudioRequest, runWhisper } from '../../../server/utils/whisper'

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

function emptyStream(): ReadableStream {
  return new ReadableStream({ start(c) { c.close() } })
}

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

beforeEach(() => unlink.mockClear())
afterEach(() => vi.unstubAllGlobals())

describe('parseAudioRequest', () => {
  it('rejects non-multipart requests', async () => {
    const r = await parseAudioRequest(makeReq({ contentType: 'application/json' }))
    expect(r).toMatchObject({ ok: false, status: 400, error: expect.stringMatching(/multipart/i) })
  })

  it('rejects when audio field is missing', async () => {
    const r = await parseAudioRequest(multipartReq({ language: 'de' }))
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/audio field is required/i) })
  })

  it('rejects unsupported mime types', async () => {
    const file = new File([new Uint8Array(5)], 'note.txt', { type: 'text/plain' })
    const r = await parseAudioRequest(multipartReq({ audio: file }))
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/unsupported audio type/i) })
  })

  it('falls back to "de" for an unknown language', async () => {
    const file = new File([new Uint8Array(5)], 'a.webm', { type: 'audio/webm' })
    const r = await parseAudioRequest(multipartReq({ audio: file, language: 'klingon' }))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.language).toBe('de')
  })
})

describe('runWhisper', () => {
  it('passes --word-timestamps when requested and parses per-word JSON', async () => {
    const json = JSON.stringify({
      text: 'Ich gehe',
      segments: [
        {
          avg_logprob: -0.2,
          no_speech_prob: 0.01,
          words: [
            { word: 'Ich', start: 0, end: 0.3, probability: 0.9 },
            { word: 'gehe', start: 0.3, end: 0.6, probability: 0.8 },
          ],
        },
      ],
    })
    const { spawn } = stubBun({ exitCode: 0, text: json })
    const out = await runWhisper(new ArrayBuffer(8), 'webm', { language: 'de', wordTimestamps: true })
    expect(out.ok).toBe(true)
    if (out.ok) {
      expect(out.result.text).toBe('Ich gehe')
      expect(out.result.words.map((w) => w.word)).toEqual(['Ich', 'gehe'])
      expect(out.result.segments[0].avgLogprob).toBe(-0.2)
    }
    const args = spawn.mock.calls[0][0]
    expect(args).toContain('--word-timestamps')
    expect(args).toContain('json')
  })

  it('omits --word-timestamps for plain transcription and returns text only', async () => {
    const { spawn } = stubBun({ exitCode: 0, text: '  Hallo Welt  ' })
    const out = await runWhisper(new ArrayBuffer(8), 'wav', { language: 'de', wordTimestamps: false })
    expect(out.ok).toBe(true)
    if (out.ok) {
      expect(out.result.text).toBe('Hallo Welt')
      expect(out.result.words).toEqual([])
    }
    expect(spawn.mock.calls[0][0]).not.toContain('--word-timestamps')
  })

  it('degrades to empty words when JSON output is malformed', async () => {
    stubBun({ exitCode: 0, text: 'not json' })
    const out = await runWhisper(new ArrayBuffer(8), 'webm', { language: 'de', wordTimestamps: true })
    expect(out.ok).toBe(true)
    if (out.ok) expect(out.result.words).toEqual([])
  })

  it('returns 502 on non-zero exit and cleans up temp files', async () => {
    stubBun({ exitCode: 1 })
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const out = await runWhisper(new ArrayBuffer(8), 'mp4', { language: 'de', wordTimestamps: true })
    expect(out).toMatchObject({ ok: false, status: 502 })
    expect(unlink).toHaveBeenCalledTimes(2)
    errSpy.mockRestore()
  })

  it('returns 504 when killed by the timeout', async () => {
    let resolveExit!: (code: number) => void
    const exited = new Promise<number>((r) => { resolveExit = r })
    const write = vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined)
    const proc: any = { stderr: emptyStream(), kill: vi.fn(() => resolveExit(137)), exited }
    vi.stubGlobal('Bun', {
      write,
      spawn: vi.fn(() => proc),
      file: vi.fn(() => ({ text: () => Promise.resolve('') })),
    })
    const timer = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: any) => { fn(); return 0 as any }) as any)
    const out = await runWhisper(new ArrayBuffer(8), 'ogg', { language: 'de', wordTimestamps: true })
    expect(out).toMatchObject({ ok: false, status: 504 })
    timer.mockRestore()
  })
})
