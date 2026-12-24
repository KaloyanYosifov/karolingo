import { SERVER_PORT, MAX_JSON_BODY_BYTES, MAX_STATE_BODY_BYTES, ALLOWED_ORIGINS, STATIC_DIR } from './config'
import { handleChat } from './routes/chat'
import { handleExtract } from './routes/extract'
import { handleExtractText } from './routes/extractText'
import { handleDict } from './routes/dict'
import { handleWords } from './routes/words'
import { handleSentences } from './routes/sentences'
import { handlePhrases } from './routes/phrases'
import { handleExercise } from './routes/exercise'
import { handleTranscribe } from './routes/transcribe'
import { handlePronounce } from './routes/pronounce'
import { handleState } from './routes/state'
import { handleHealth } from './routes/health'
import { isRefusedRequest } from './utils/requestGuard'
import { serveStatic } from './utils/static'
import './db/index' // initialise DB + schema
import { seedDatabase } from './db/seed'

seedDatabase()

interface Route {
  path: string
  exact?: boolean
  method?: string
  handler: (req: Request) => Promise<Response>
  skipBodyLimit?: boolean
  maxBodyBytes?: number
}

const routes: Route[] = [
  { path: '/api/chat', exact: true, method: 'POST', handler: handleChat },
  { path: '/api/extract', exact: true, method: 'POST', handler: handleExtract },
  { path: '/api/extract-text', exact: true, method: 'POST', handler: handleExtractText },
  { path: '/api/dict', method: 'GET', handler: handleDict },
  { path: '/api/words', handler: handleWords },
  { path: '/api/sentences', handler: handleSentences },
  { path: '/api/phrases', handler: handlePhrases },
  { path: '/api/exercise', handler: handleExercise },
  { path: '/api/transcribe', exact: true, method: 'POST', handler: handleTranscribe, skipBodyLimit: true },
  { path: '/api/pronounce', exact: true, method: 'POST', handler: handlePronounce, skipBodyLimit: true },
  { path: '/api/state', handler: handleState, maxBodyBytes: MAX_STATE_BODY_BYTES },
  { path: '/api/health', exact: true, method: 'GET', handler: handleHealth },
]

function matchRoute(path: string, method: string): Route | undefined {
  return routes.find(
    (r) =>
      (r.method === undefined || r.method === method) &&
      (r.exact ? path === r.path : path.startsWith(r.path)),
  )
}

function getCorsOrigin(req: Request): string {
  const origin = req.headers.get('origin') ?? ''
  return ALLOWED_ORIGINS.has(origin) ? origin : ''
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = getCorsOrigin(req)
  if (!origin) return { 'Content-Type': 'application/json' }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
    'Vary': 'Origin',
  }
}

Bun.serve({
  port: SERVER_PORT,
  // Claude and article fetches have their own timeouts and can be silent for longer than Bun's 10 s default.
  idleTimeout: 0,
  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(req) })
    }

    if (!path.startsWith('/api/')) {
      if (STATIC_DIR) return serveStatic(req, STATIC_DIR)
      return new Response('Not found', { status: 404 })
    }

    if (isRefusedRequest(req)) {
      return new Response(JSON.stringify({ error: 'Cross-site request refused' }), {
        status: 403,
        headers: corsHeaders(req),
      })
    }

    const matched = matchRoute(path, req.method)
    if (!matched) {
      return new Response('Not found', { status: 404 })
    }

    const contentLength = req.headers.get('content-length')
    if (contentLength && !matched.skipBodyLimit) {
      if (parseInt(contentLength) > (matched.maxBodyBytes ?? MAX_JSON_BODY_BYTES)) {
        return new Response(JSON.stringify({ error: 'Request body too large' }), {
          status: 413,
          headers: corsHeaders(req),
        })
      }
    }

    const response = await matched.handler(req)

    const origin = getCorsOrigin(req)
    if (origin) {
      response.headers.set('Access-Control-Allow-Origin', origin)
      response.headers.set('Vary', 'Origin')
    }

    return response
  },
})

console.log(`Bun proxy server running on port ${SERVER_PORT}`)
