import { stat } from 'fs/promises'
import { extname, join, resolve, sep } from 'path'

const NO_CACHE = 'no-cache'
const IMMUTABLE = 'public, max-age=31536000, immutable'

const CONTENT_TYPES: Record<string, string> = {
  '.webmanifest': 'application/manifest+json',
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

function fileResponse(path: string, cacheControl: string): Response {
  const file = Bun.file(path)
  const type = CONTENT_TYPES[extname(path)] ?? file.type
  return new Response(file, { headers: { 'Content-Type': type, 'Cache-Control': cacheControl } })
}

/** Serves the built app from `root`, with `index.html` for every client route. */
export async function serveStatic(req: Request, root: string): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(req.url).pathname)
  } catch {
    return new Response('Bad request', { status: 400 })
  }

  const base = resolve(root)
  const target = resolve(join(base, pathname))
  if (target !== base && !target.startsWith(base + sep)) {
    return new Response('Not found', { status: 404 })
  }

  if (pathname.startsWith('/assets/')) {
    return (await isFile(target)) ? fileResponse(target, IMMUTABLE) : new Response('Not found', { status: 404 })
  }

  if (await isFile(target)) return fileResponse(target, NO_CACHE)
  return fileResponse(join(base, 'index.html'), NO_CACHE)
}
