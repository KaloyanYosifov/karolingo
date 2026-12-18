import { LLM_TIMEOUT_MS } from '../config'
import { json, jsonError } from '../utils/http'
import { ClaudeError, runClaude, toPrompt, type ChatMessage } from '../utils/claude'

// The response keeps the OpenAI chat-completions shape (JSON or SSE), so the
// frontend parser does not depend on the LLM provider.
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

  const messages = (body.messages as unknown[])
    .filter((m): m is ChatMessage => {
      const r = m as Record<string, unknown> | null
      return !!r && typeof r.role === 'string' && typeof r.content === 'string'
    })
  if (messages.length === 0) {
    return jsonError('messages array required', 400)
  }

  const { system, prompt } = toPrompt(messages)

  if (body.stream !== true) {
    try {
      const content = await runClaude({ system, prompt, timeoutMs: LLM_TIMEOUT_MS })
      return json({ choices: [{ message: { role: 'assistant', content } }] })
    } catch (err) {
      return claudeErrorResponse(err)
    }
  }

  const encoder = new TextEncoder()
  const sse = (data: string) => encoder.encode(`data: ${data}\n\n`)
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c
    },
  })

  // Hold the response until the first token or an error, so a failure still
  // reaches the client as an HTTP error status.
  let firstToken!: () => void
  const ready = new Promise<void>((resolve) => {
    firstToken = resolve
  })

  const run = runClaude({
    system,
    prompt,
    timeoutMs: LLM_TIMEOUT_MS,
    onText: (text) => {
      controller.enqueue(sse(JSON.stringify({ choices: [{ delta: { content: text } }] })))
      firstToken()
    },
  })

  try {
    await Promise.race([ready, run])
  } catch (err) {
    return claudeErrorResponse(err)
  }

  run.then(
    () => {
      controller.enqueue(sse('[DONE]'))
      controller.close()
    },
    (err) => controller.error(err),
  )

  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  })
}

function claudeErrorResponse(err: unknown): Response {
  if (err instanceof ClaudeError && err.timedOut) return jsonError('LLM timeout', 504)
  console.error('[chat]', err)
  return jsonError(err instanceof Error ? err.message : 'LLM unavailable', 502)
}
