export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function jsonError(message: string, status: number): Response {
  return json({ error: message }, status)
}

export function pathParts(req: Request): string[] {
  return new URL(req.url).pathname.split('/').filter(Boolean)
}

// Wraps a route handler with the shared catch → 500 envelope.
export function route(
  tag: string,
  handler: (req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    try {
      return await handler(req)
    } catch (err: unknown) {
      console.error(`[${tag}]`, err)
      return jsonError('Internal server error', 500)
    }
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}
