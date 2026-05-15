import { EXTRACT_TIMEOUT_MS, EXTRACT_MAX_BODY_BYTES } from '../config'
import { extractReadableContent } from '../utils/readability'

const BLOCKED_HOSTS = [
  /^localhost$/i,
  /^127\.\d+\.\d+\.\d+$/,
  /^10\.\d+\.\d+\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/,
  /^192\.168\.\d+\.\d+$/,
  /^169\.254\.\d+\.\d+$/,
  /^0\.0\.0\.0$/,
  /^\[::1?\]$/,
  /^metadata\.google\.internal$/i,
]

function isBlockedHost(hostname: string): boolean {
  return BLOCKED_HOSTS.some((re) => re.test(hostname))
}

export async function handleExtract(req: Request): Promise<Response> {
  let body: { url?: string }
  try {
    body = await req.json()
  } catch {
    return jsonError('Invalid JSON', 400)
  }

  const { url } = body
  if (!url || typeof url !== 'string') {
    return jsonError('url is required', 400)
  }

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return jsonError('Invalid URL', 400)
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return jsonError('Only HTTP and HTTPS protocols are accepted', 400)
  }

  if (isBlockedHost(parsed.hostname)) {
    return jsonError('Requests to internal/private network addresses are not allowed', 403)
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GermanB1LearningApp/1.0' },
    })
    clearTimeout(timeout)

    if (!response.ok) {
      return jsonError(`Target URL returned ${response.status}`, 502)
    }

    const contentLength = response.headers.get('content-length')
    if (contentLength && parseInt(contentLength) > EXTRACT_MAX_BODY_BYTES) {
      return jsonError('Response too large', 502)
    }

    const html = await response.text()
    if (html.length > EXTRACT_MAX_BODY_BYTES) {
      return jsonError('Response too large', 502)
    }

    const result = extractReadableContent(html)
    if (!result || !result.textContent) {
      return jsonError('Could not extract readable content', 422)
    }

    return new Response(
      JSON.stringify({
        title: result.title,
        content: result.textContent,
        excerpt: result.excerpt,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  } catch (err: unknown) {
    clearTimeout(timeout)
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonError('Request timeout', 502)
    }
    return jsonError('URL unreachable', 502)
  }
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
