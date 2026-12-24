import { isStateKey, listVersions, readState, saveState } from '../db/stateStore'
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
    if (req.method === 'GET') return json(listVersions())
    return jsonError('Not found', 404)
  }

  if (!isStateKey(key)) return jsonError('Unknown state key', 400)

  if (req.method === 'GET') {
    const snapshot = readState(key)
    if (!snapshot) return jsonError('No snapshot', 404)
    return json({ data: snapshot.data, version: snapshot.version })
  }

  if (req.method === 'PUT') {
    let body: { baseVersion?: unknown; data?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonError('Invalid JSON body', 400)
    }
    const { baseVersion, data } = body ?? {}
    if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 0) {
      return jsonError('baseVersion must be a non-negative integer', 400)
    }
    if (typeof data !== 'string' || !isValidJson(data)) {
      return jsonError('data must be a JSON string', 400)
    }

    const result = saveState(key, baseVersion, data)
    if (!result.ok) return json({ error: 'Version conflict', version: result.version }, 409)
    return json({ version: result.version })
  }

  return jsonError('Not found', 404)
})
