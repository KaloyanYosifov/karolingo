import { isKnownRev, isStateKey, listRevs, readState, saveState } from '../db/stateStore'
import { json, jsonError, pathParts, route } from '../utils/http'

function isValidJson(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

export const handleState = route('state', async (req) => {
  // /api/state or /api/state/:key
  const key = pathParts(req)[2]

  if (key === undefined) {
    if (req.method === 'GET') return json(listRevs())
    return jsonError('Not found', 404)
  }

  if (!isStateKey(key)) return jsonError('Unknown state key', 400)

  if (req.method === 'GET') {
    const snapshot = readState(key)
    if (!snapshot) return jsonError('No snapshot', 404)
    const base = new URL(req.url).searchParams.get('base')
    return json({ ...snapshot, known: base === null || isKnownRev(key, base) })
  }

  if (req.method === 'PUT') {
    let body: { baseRev?: unknown; data?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonError('Invalid JSON body', 400)
    }
    const { baseRev, data } = body ?? {}
    if (baseRev !== null && (typeof baseRev !== 'string' || baseRev === '')) {
      return jsonError('baseRev must be null or a snapshot id', 400)
    }
    if (typeof data !== 'string' || !isValidJson(data)) {
      return jsonError('data must be a JSON string', 400)
    }

    const result = saveState(key, baseRev, data)
    if (!result.ok) return jsonError('Version conflict', 409)
    return json({ rev: result.rev })
  }

  return jsonError('Not found', 404)
})
