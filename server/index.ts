import { SERVER_PORT, MAX_JSON_BODY_BYTES, ALLOWED_ORIGINS } from './config'
import { handleChat } from './routes/chat'
import { handleExtract } from './routes/extract'
import { handleExtractText } from './routes/extractText'
import { handleDict } from './routes/dict'
import { handleWords } from './routes/words'
import { handleSentences } from './routes/sentences'
import { handlePhrases } from './routes/phrases'
import { handleFlashcards } from './routes/flashcards'
import { handleCorrections } from './routes/corrections'
import { handleMistakes } from './routes/mistakes'
import { handleSettings } from './routes/settings'
import { handleExercise } from './routes/exercise'
import { handleTranscribe } from './routes/transcribe'
import './db/index' // initialise DB + schema
import { seedDatabase } from './db/seed'

seedDatabase()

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
  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(req) })
    }

    if (!path.startsWith('/api/')) {
      return new Response('Not found', { status: 404 })
    }

    const contentLength = req.headers.get('content-length')
    if (contentLength && path !== '/api/transcribe') {
      if (parseInt(contentLength) > MAX_JSON_BODY_BYTES) {
        return new Response(JSON.stringify({ error: 'Request body too large' }), {
          status: 413,
          headers: corsHeaders(req),
        })
      }
    }

    let response: Response

    if (path === '/api/chat' && req.method === 'POST') {
      response = await handleChat(req)
    } else if (path === '/api/extract' && req.method === 'POST') {
      response = await handleExtract(req)
    } else if (path === '/api/extract-text' && req.method === 'POST') {
      response = await handleExtractText(req)
    } else if (path.startsWith('/api/dict') && req.method === 'GET') {
      response = await handleDict(req)
    } else if (path.startsWith('/api/words')) {
      response = await handleWords(req)
    } else if (path.startsWith('/api/sentences')) {
      response = await handleSentences(req)
    } else if (path.startsWith('/api/phrases')) {
      response = await handlePhrases(req)
    } else if (path.startsWith('/api/flashcards')) {
      response = await handleFlashcards(req)
    } else if (path.startsWith('/api/corrections')) {
      response = await handleCorrections(req)
    } else if (path.startsWith('/api/mistakes')) {
      response = await handleMistakes(req)
    } else if (path.startsWith('/api/settings')) {
      response = await handleSettings(req)
    } else if (path.startsWith('/api/exercise')) {
      response = await handleExercise(req)
    } else if (path === '/api/transcribe' && req.method === 'POST') {
      response = await handleTranscribe(req)
    } else {
      return new Response('Not found', { status: 404 })
    }

    const origin = getCorsOrigin(req)
    if (origin) {
      response.headers.set('Access-Control-Allow-Origin', origin)
      response.headers.set('Vary', 'Origin')
    }

    return response
  },
})

console.log(`Bun proxy server running on port ${SERVER_PORT}`)
