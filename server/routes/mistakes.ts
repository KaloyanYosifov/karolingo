import { db, ensureAgent } from '../db/index'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function handleMistakes(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const parts = url.pathname.split('/').filter(Boolean)
  const id = parts[2]
  const agentId = url.searchParams.get('agentId')

  try {
    if (req.method === 'GET') {
      let rows: any[]
      if (agentId) {
        rows = db.prepare('SELECT * FROM mistakes WHERE agent_id = ? ORDER BY timestamp DESC').all(agentId) as any[]
      } else {
        rows = db.prepare('SELECT * FROM mistakes ORDER BY timestamp DESC').all() as any[]
      }
      return new Response(JSON.stringify(rows.map(rowToMistake)), { headers: JSON_HEADERS })
    }

    if (req.method === 'POST') {
      const body = await req.json() as any
      const newId = body.id ?? `m-${Date.now()}`
      if (body.agentId) ensureAgent(body.agentId)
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
      return new Response(JSON.stringify(rowToMistake(created as any)), { status: 201, headers: JSON_HEADERS })
    }

    if (req.method === 'DELETE' && id) {
      db.prepare('DELETE FROM mistakes WHERE id = ?').run(id)
      return new Response(null, { status: 204, headers: {} })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: JSON_HEADERS })
  } catch (err: unknown) {
    console.error('[mistakes]', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: JSON_HEADERS })
  }
}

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
