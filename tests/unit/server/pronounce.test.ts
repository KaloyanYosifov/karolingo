import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { unlink } = vi.hoisted(() => ({
  unlink: vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined),
}))
vi.mock('node:fs/promises', () => ({ unlink, default: { unlink } }))

import { handlePronounce } from '../../../server/routes/pronounce'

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
  const proc: any = {
    stderr: emptyStream(),
    kill: vi.fn<(...args: any[]) => any>(),
    exited: Promise.resolve(opts.exitCode ?? 0),
  }
  vi.stubGlobal('Bun', {
    write: vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined),
    spawn: vi.fn<(...args: any[]) => any>(() => proc),
    file: vi.fn<(...args: any[]) => any>(() => ({ text: () => Promise.resolve(opts.text ?? '') })),
  })
}

beforeEach(() => unlink.mockClear())
afterEach(() => vi.unstubAllGlobals())

describe('handlePronounce', () => {
  it('returns 400 for a non-multipart request', async () => {
    const res = await handlePronounce(makeReq({ contentType: 'application/json' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when audio exceeds 10MB', async () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.webm', { type: 'audio/webm' })
    const res = await handlePronounce(multipartReq({ audio: big }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/10 MB/i)
  })

  it('returns 200 with text, words and segments on success', async () => {
    stubBun({
      exitCode: 0,
      text: JSON.stringify({
        text: 'Ich gehe',
        segments: [
          {
            avg_logprob: -0.3,
            no_speech_prob: 0.02,
            words: [
              { word: 'Ich', start: 0, end: 0.3, probability: 0.91 },
              { word: 'gehe', start: 0.3, end: 0.6, probability: 0.4 },
            ],
          },
        ],
      }),
    })
    const file = new File([new Uint8Array(10)], 'a.webm', { type: 'audio/webm' })
    const res = await handlePronounce(multipartReq({ audio: file, language: 'de' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.text).toBe('Ich gehe')
    expect(data.words).toHaveLength(2)
    expect(data.words[1].probability).toBe(0.4)
    expect(data.segments[0].noSpeechProb).toBe(0.02)
    expect(unlink).toHaveBeenCalledTimes(2)
  })

  it('returns empty words when the model emits no word data', async () => {
    stubBun({ exitCode: 0, text: JSON.stringify({ text: 'Hallo', segments: [] }) })
    const file = new File([new Uint8Array(10)], 'a.wav', { type: 'audio/wav' })
    const res = await handlePronounce(multipartReq({ audio: file }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.text).toBe('Hallo')
    expect(data.words).toEqual([])
  })

  it('returns 502 when whisper fails', async () => {
    stubBun({ exitCode: 1 })
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const file = new File([new Uint8Array(10)], 'a.mp4', { type: 'audio/mp4' })
    const res = await handlePronounce(multipartReq({ audio: file }))
    expect(res.status).toBe(502)
    errSpy.mockRestore()
  })
})
