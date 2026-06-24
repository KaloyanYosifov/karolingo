import type { PronounceResponse } from '@/types'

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
    throw new Error(err.error ?? `${method} ${path} failed: ${res.status}`)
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

export async function apiDelete(path: string): Promise<void> {
  const res = await fetch(path, { method: 'DELETE' })
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`)
}

// Fire-and-forget persistence: the server DB is a best-effort mirror of
// client state, so failures only warn instead of surfacing to the UI.
export function apiPersist(path: string, body: unknown, method: 'POST' | 'PUT' = 'POST'): void {
  void request(method, path, body).catch((err) => {
    console.warn(`[persist] ${method} ${path}:`, err)
  })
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
