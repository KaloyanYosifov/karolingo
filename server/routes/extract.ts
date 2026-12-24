import { EXTRACT_TIMEOUT_MS, EXTRACT_MAX_BODY_BYTES } from '../config'
import { extractReadableContent } from '../utils/readability'
import { json, jsonError, isAbortError } from '../utils/http'
import { publicFetch, BlockedAddressError } from '../utils/publicFetch'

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

  try {
    const response = await publicFetch(url, {
      headers: { 'User-Agent': 'GermanB1LearningApp/1.0' },
    }, EXTRACT_TIMEOUT_MS)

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

    return json({
      title: result.title,
      content: result.textContent,
      excerpt: result.excerpt,
    })
  } catch (err: unknown) {
    if (err instanceof BlockedAddressError) {
      return jsonError('Requests to internal/private network addresses are not allowed', 403)
    }
    if (isAbortError(err)) {
      return jsonError('Request timeout', 502)
    }
    return jsonError('URL unreachable', 502)
  }
}
