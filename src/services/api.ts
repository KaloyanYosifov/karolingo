import type { PronounceResponse } from '@/types'

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// All requests go through the Vite dev proxy (see vite.config.ts) to the Bun server.
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string }
    throw new ApiError(err.error ?? `${method} ${path} failed: ${res.status}`, res.status)
  }
  return res.json()
}

export async function apiGet<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  return request<T>('PUT', path, body)
}

export async function apiTranscribe(blob: Blob, language?: string): Promise<string> {
  const form = new FormData()
  form.append('audio', blob, 'recording.webm')
  if (language) form.append('language', language)
  const res = await fetch('/api/transcribe', { method: 'POST', body: form })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(err.error ?? `Transcription failed: ${res.status}`)
  }
  const data = (await res.json()) as { text: string }
  return data.text
}

export async function apiPronounce(blob: Blob, language = 'de'): Promise<PronounceResponse> {
  const form = new FormData()
  form.append('audio', blob, 'recording.webm')
  form.append('language', language)
  const res = await fetch('/api/pronounce', { method: 'POST', body: form })
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(err.error ?? `Transcription failed: ${res.status}`)
  }
  return (await res.json()) as PronounceResponse
}
