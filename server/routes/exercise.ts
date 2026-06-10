import { db } from '../db/index'
import { json, jsonError, pathParts, route } from '../utils/http'

export const handleExercise = route('exercise', async (req) => {
  const parts = pathParts(req)
  // ['api', 'exercise', 'progress' | 'history', <id>]
  const resource = parts[2] // 'progress' or 'history'
  const id = parts[3]

  if (resource === 'progress') {
    if (req.method === 'GET') {
      const rows = db.prepare('SELECT * FROM exercise_progress ORDER BY last_attempted DESC').all()
      return json((rows as any[]).map(rowToProgress))
    }

    if (req.method === 'PUT' && id) {
      const body = await req.json() as any
      db.prepare(`
        INSERT INTO exercise_progress (exercise_id, exercise_type, attempts, correct_count, last_attempted, needs_review)
        VALUES ($exerciseId, $exerciseType, $attempts, $correctCount, $lastAttempted, $needsReview)
        ON CONFLICT(exercise_id) DO UPDATE SET
          exercise_type = COALESCE($exerciseType, exercise_type),
          attempts = COALESCE($attempts, attempts),
          correct_count = COALESCE($correctCount, correct_count),
          last_attempted = COALESCE($lastAttempted, last_attempted),
          needs_review = COALESCE($needsReview, needs_review)
      `).run({
        $exerciseId: id,
        $exerciseType: body.exerciseType ?? null,
        $attempts: body.attempts ?? null,
        $correctCount: body.correctCount ?? null,
        $lastAttempted: body.lastAttempted ?? null,
        $needsReview: body.needsReview !== undefined ? (body.needsReview ? 1 : 0) : null,
      })
      const updated = db.prepare('SELECT * FROM exercise_progress WHERE exercise_id = ?').get(id)
      return json(rowToProgress(updated as any))
    }
  }

  if (resource === 'history') {
    if (req.method === 'GET') {
      const sessions = db.prepare('SELECT * FROM session_history ORDER BY completed_at DESC LIMIT 100').all() as any[]
      const sessionIds = sessions.map((s) => s.id)
      const results = sessionIds.length > 0
        ? db.prepare(`
            SELECT * FROM session_results
            WHERE session_id IN (${sessionIds.map(() => '?').join(',')})
          `).all(...sessionIds) as any[]
        : []

      const resultsBySession: Record<number, any[]> = {}
      for (const r of results) {
        if (!resultsBySession[r.session_id]) resultsBySession[r.session_id] = []
        resultsBySession[r.session_id].push({
          exerciseId: r.exercise_id,
          exerciseType: r.exercise_type,
          correct: r.correct === 1,
          userAnswer: r.user_answer,
          correctAnswer: r.correct_answer,
        })
      }

      const history = sessions.map((s) => ({
        id: s.id,
        total: s.total,
        correct: s.correct,
        accuracy: s.accuracy,
        completedAt: s.completed_at,
        mistakes: (resultsBySession[s.id] ?? []).filter((r) => !r.correct),
      }))

      return json(history)
    }

    if (req.method === 'POST') {
      const body = await req.json() as any
      const { total, correct, accuracy, completedAt, results } = body

      const saveSession = db.transaction(() => {
        const sessionResult = db.prepare(`
          INSERT INTO session_history (total, correct, accuracy, completed_at)
          VALUES (?, ?, ?, ?)
        `).run(total, correct, accuracy, completedAt ?? new Date().toISOString())

        const sessionId = sessionResult.lastInsertRowid

        if (results?.length) {
          const insertResult = db.prepare(`
            INSERT INTO session_results (session_id, exercise_id, exercise_type, correct, user_answer, correct_answer)
            VALUES (?, ?, ?, ?, ?, ?)
          `)
          for (const r of results) {
            insertResult.run(sessionId, r.exerciseId, r.exerciseType, r.correct ? 1 : 0, r.userAnswer, r.correctAnswer)
          }
        }

        return sessionId
      })

      return json({ id: saveSession() }, 201)
    }
  }

  return jsonError('Not found', 404)
})

function rowToProgress(row: any) {
  return {
    exerciseId: row.exercise_id,
    exerciseType: row.exercise_type,
    attempts: row.attempts,
    correctCount: row.correct_count,
    lastAttempted: row.last_attempted,
    needsReview: row.needs_review === 1,
  }
}
