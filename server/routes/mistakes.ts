import { db, ensureAgent } from '../db/index'
import { json, jsonError, pathParts, route } from '../utils/http'

export const handleMistakes = route('mistakes', async (req) => {
  const url = new URL(req.url)
  const id = pathParts(req)[2]
  const agentId = url.searchParams.get('agentId')

  if (req.method === 'GET') {
    let rows: any[]
    if (agentId) {
      rows = db.prepare('SELECT * FROM mistakes WHERE agent_id = ? ORDER BY timestamp DESC').all(agentId) as any[]
    } else {
      rows = db.prepare('SELECT * FROM mistakes ORDER BY timestamp DESC').all() as any[]
    }
    return json(rows.map(rowToMistake))
  }

  if (req.method === 'POST') {
    const body = await req.json() as any
    const newId = body.id ?? `m-${Date.now()}`
    if (body.agentId) ensureAgent(body.agentId, body.agentName)
    db.prepare(`
      INSERT OR IGNORE INTO mistakes (id, agent_id, mistake, correction, rule, category, timestamp, reviewed_count)
      VALUES ($id, $agentId, $mistake, $correction, $rule, $category, $timestamp, $reviewedCount)
    `).run({
      $id: newId,
      $agentId: body.agentId ?? null,
      $mistake: body.mistake,
      $correction: body.correction,
      $rule: body.rule ?? null,
      $category: body.category ?? null,
      $timestamp: body.timestamp ?? new Date().toISOString(),
      $reviewedCount: body.reviewedCount ?? 0,
    })
    const created = db.prepare('SELECT * FROM mistakes WHERE id = ?').get(newId)
    return json(rowToMistake(created as any), 201)
  }

  if (req.method === 'DELETE' && id) {
    db.prepare('DELETE FROM mistakes WHERE id = ?').run(id)
    return new Response(null, { status: 204 })
  }

  return jsonError('Not found', 404)
})

function rowToMistake(row: any) {
  return {
    id: row.id,
    agentId: row.agent_id,
    mistake: row.mistake,
    correction: row.correction,
    rule: row.rule,
    category: row.category,
    timestamp: row.timestamp,
    reviewedCount: row.reviewed_count,
  }
}
