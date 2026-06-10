import { db } from '../db/index'
import { json, jsonError, route } from '../utils/http'

export const handleSettings = route('settings', async (req) => {
  if (req.method === 'GET') {
    const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as any
    return json(rowToSettings(row))
  }

  if (req.method === 'PUT') {
    const body = await req.json() as any
    db.prepare(`
      UPDATE settings SET
        exercise_session_size = COALESCE($exerciseSessionSize, exercise_session_size),
        review_ratio = COALESCE($reviewRatio, review_ratio),
        preferred_categories = COALESCE($preferredCategories, preferred_categories),
        active_agent_id = COALESCE($activeAgentId, active_agent_id),
        corrections_enabled = COALESCE($correctionsEnabled, corrections_enabled)
      WHERE id = 1
    `).run({
      $exerciseSessionSize: body.exerciseSessionSize ?? null,
      $reviewRatio: body.reviewRatio ?? null,
      $preferredCategories: body.preferredCategories !== undefined ? JSON.stringify(body.preferredCategories) : null,
      $activeAgentId: body.activeAgentId ?? null,
      $correctionsEnabled: body.correctionsEnabled !== undefined ? (body.correctionsEnabled ? 1 : 0) : null,
    })
    const updated = db.prepare('SELECT * FROM settings WHERE id = 1').get() as any
    return json(rowToSettings(updated))
  }

  return jsonError('Not found', 404)
})

function rowToSettings(row: any) {
  return {
    exerciseSessionSize: row.exercise_session_size,
    reviewRatio: row.review_ratio,
    preferredCategories: row.preferred_categories ? JSON.parse(row.preferred_categories) : [],
    activeAgentId: row.active_agent_id,
    correctionsEnabled: row.corrections_enabled === 1,
  }
}
