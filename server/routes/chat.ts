import { LLM_BASE_URL, LLM_MODEL, LLM_TIMEOUT_MS } from '../config'
import { jsonError, fetchWithTimeout, isAbortError } from '../utils/http'

export async function handleChat(req: Request): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return jsonError('Invalid JSON', 400)
  }

  if (!body.messages || !Array.isArray(body.messages)) {
    return jsonError('messages array required', 400)
  }

  const payload = {
    model: LLM_MODEL,
    messages: body.messages,
    stream: body.stream ?? false,
    temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
    max_tokens: typeof body.max_tokens === 'number' ? Math.min(body.max_tokens as number, 16384) : 8192,
  }

  try {
    const upstream = await fetchWithTimeout(`${LLM_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, LLM_TIMEOUT_MS)

    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json',
      },
    })
  } catch (err: unknown) {
    if (isAbortError(err)) {
      return jsonError('LLM timeout', 504)
    }
    return jsonError('LLM unreachable', 502)
  }
}
