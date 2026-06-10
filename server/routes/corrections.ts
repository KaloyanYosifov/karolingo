import { db, ensureAgent } from '../db/index'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function handleCorrections(req: Request): Promise<Response> {
  try {
    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT
          cp.id as payload_id,
          cp.has_errors,
          cp.overall_feedback,
          m.id as message_id,
          m.agent_id,
          m.role,
          m.content,
          m.timestamp,
          m.corrections_status
        FROM correction_payloads cp
        JOIN messages m ON cp.message_id = m.id
        ORDER BY m.timestamp DESC
        LIMIT 200
      `).all() as any[]

      const payloadIds = rows.map((r) => r.payload_id)
      const errors = payloadIds.length > 0
        ? db.prepare(`
            SELECT * FROM correction_errors
            WHERE payload_id IN (${payloadIds.map(() => '?').join(',')})
          `).all(...payloadIds) as any[]
        : []

      const errorsByPayload: Record<number, any[]> = {}
      for (const e of errors) {
        if (!errorsByPayload[e.payload_id]) errorsByPayload[e.payload_id] = []
        errorsByPayload[e.payload_id].push({
          id: e.id,
          original: e.original,
          corrected: e.corrected,
          explanation: e.explanation,
          category: e.category,
          startIndex: e.start_index,
          endIndex: e.end_index,
        })
      }

      const result = rows.map((r) => ({
        payloadId: r.payload_id,
        hasErrors: r.has_errors === 1,
        overallFeedback: r.overall_feedback,
        message: {
          id: r.message_id,
          agentId: r.agent_id,
          role: r.role,
          content: r.content,
          timestamp: r.timestamp,
          correctionsStatus: r.corrections_status,
        },
        errors: errorsByPayload[r.payload_id] ?? [],
      }))

      return new Response(JSON.stringify(result), { headers: JSON_HEADERS })
    }

    if (req.method === 'POST') {
      const body = await req.json() as any
      const { agentId, messageContent, role, timestamp, payload } = body

      if (agentId) ensureAgent(agentId)

      const insertAll = db.transaction(() => {
        const msgResult = db.prepare(`
          INSERT INTO messages (agent_id, role, content, timestamp, corrections_status)
          VALUES (?, ?, ?, ?, ?)
        `).run(agentId ?? null, role ?? 'user', messageContent ?? '', timestamp ?? new Date().toISOString(), 'resolved')

        const msgId = msgResult.lastInsertRowid

        const payloadResult = db.prepare(`
          INSERT INTO correction_payloads (message_id, has_errors, overall_feedback)
          VALUES (?, ?, ?)
        `).run(msgId, payload?.hasErrors ? 1 : 0, payload?.overallFeedback ?? '')

        const payloadId = payloadResult.lastInsertRowid

        if (payload?.errors?.length) {
          const insertError = db.prepare(`
            INSERT INTO correction_errors (payload_id, original, corrected, explanation, category, start_index, end_index)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `)
          for (const e of payload.errors) {
            insertError.run(payloadId, e.original, e.corrected, e.explanation, e.category, e.startIndex ?? 0, e.endIndex ?? 0)
          }
        }

        return { msgId, payloadId }
      })

      const ids = insertAll()
      return new Response(JSON.stringify(ids), { status: 201, headers: JSON_HEADERS })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: JSON_HEADERS })
  } catch (err: unknown) {
    console.error('[corrections]', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: JSON_HEADERS })
  }
}
