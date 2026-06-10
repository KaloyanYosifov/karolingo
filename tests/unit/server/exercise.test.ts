import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handleExercise } = await import('../../../server/routes/exercise')

function req(method: string, path: string, body?: unknown): Request {
  return new Request(`http://x${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('handleExercise', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  describe('progress', () => {
    it('GET lists progress mapped to camelCase', async () => {
      mock.onAll('SELECT * FROM exercise_progress ORDER BY', [
        { exercise_id: 'e1', exercise_type: 'word', attempts: 3, correct_count: 2, last_attempted: '2026-01-01', needs_review: 1 },
      ])
      const res = await handleExercise(req('GET', '/api/exercise/progress'))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data[0]).toEqual({
        exerciseId: 'e1',
        exerciseType: 'word',
        attempts: 3,
        correctCount: 2,
        lastAttempted: '2026-01-01',
        needsReview: true,
      })
    })

    it('PUT upserts and returns the mapped row', async () => {
      mock.onGet('SELECT * FROM exercise_progress WHERE exercise_id', {
        exercise_id: 'e1', exercise_type: 'word', attempts: 4, correct_count: 3, last_attempted: '2026-02-01', needs_review: 0,
      })
      const res = await handleExercise(req('PUT', '/api/exercise/progress/e1', {
        exerciseType: 'word', attempts: 4, correctCount: 3, lastAttempted: '2026-02-01', needsReview: false,
      }))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.exerciseId).toBe('e1')
      expect(data.needsReview).toBe(false)

      const upsert = mock.runs.find((r) => r.sql.includes('INSERT INTO exercise_progress'))!
      const p = upsert.args[0] as Record<string, unknown>
      expect(p.$exerciseId).toBe('e1')
      expect(p.$attempts).toBe(4)
      expect(p.$needsReview).toBe(0)
    })

    it('PUT sends nulls for omitted fields', async () => {
      mock.onGet('SELECT * FROM exercise_progress WHERE exercise_id', { exercise_id: 'e2', needs_review: 1 })
      await handleExercise(req('PUT', '/api/exercise/progress/e2', {}))
      const upsert = mock.runs.find((r) => r.sql.includes('INSERT INTO exercise_progress'))!
      const p = upsert.args[0] as Record<string, unknown>
      expect(p.$exerciseType).toBeNull()
      expect(p.$attempts).toBeNull()
      expect(p.$needsReview).toBeNull()
    })

    it('PUT without id falls through to 404', async () => {
      const res = await handleExercise(req('PUT', '/api/exercise/progress'))
      expect(res.status).toBe(404)
    })
  })

  describe('history', () => {
    it('GET groups results by session and keeps only mistakes', async () => {
      mock.onAll('SELECT * FROM session_history', [
        { id: 1, total: 5, correct: 4, accuracy: 0.8, completed_at: '2026-01-02' },
        { id: 2, total: 2, correct: 2, accuracy: 1, completed_at: '2026-01-01' },
      ])
      mock.onAll('SELECT * FROM session_results', [
        { session_id: 1, exercise_id: 'a', exercise_type: 'word', correct: 1, user_answer: 'x', correct_answer: 'x' },
        { session_id: 1, exercise_id: 'b', exercise_type: 'word', correct: 0, user_answer: 'wrong', correct_answer: 'right' },
        { session_id: 2, exercise_id: 'c', exercise_type: 'word', correct: 1, user_answer: 'y', correct_answer: 'y' },
      ])
      const res = await handleExercise(req('GET', '/api/exercise/history'))
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data).toHaveLength(2)
      // session 1 has one incorrect result -> one mistake
      expect(data[0].id).toBe(1)
      expect(data[0].mistakes).toEqual([
        { exerciseId: 'b', exerciseType: 'word', correct: false, userAnswer: 'wrong', correctAnswer: 'right' },
      ])
      // session 2 has no mistakes
      expect(data[1].mistakes).toEqual([])
      // verify the IN clause was built with one placeholder per session id
      const resultsQuery = mock.prepared.find((s) => s.includes('FROM session_results'))!
      expect(resultsQuery).toContain('IN (?,?)')
    })

    it('GET with no sessions skips the results query and returns empty', async () => {
      mock.onAll('SELECT * FROM session_history', [])
      const res = await handleExercise(req('GET', '/api/exercise/history'))
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual([])
      expect(mock.prepared.some((s) => s.includes('FROM session_results'))).toBe(false)
    })

    it('POST inserts a session in a transaction and returns {id} 201', async () => {
      mock.onRun('INSERT INTO session_history', { lastInsertRowid: 42, changes: 1 })
      const res = await handleExercise(req('POST', '/api/exercise/history', {
        total: 3, correct: 2, accuracy: 0.66, completedAt: '2026-03-01',
        results: [
          { exerciseId: 'a', exerciseType: 'word', correct: true, userAnswer: 'x', correctAnswer: 'x' },
          { exerciseId: 'b', exerciseType: 'word', correct: false, userAnswer: 'q', correctAnswer: 'r' },
        ],
      }))
      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ id: 42 })
      expect(mock.db.transaction).toHaveBeenCalled()

      const sessionInsert = mock.runs.find((r) => r.sql.includes('INSERT INTO session_history'))!
      expect(sessionInsert.args).toEqual([3, 2, 0.66, '2026-03-01'])

      const resultRuns = mock.runs.filter((r) => r.sql.includes('INSERT INTO session_results'))
      expect(resultRuns).toHaveLength(2)
      // correct flag mapped to 1/0
      expect(resultRuns[0].args).toEqual([42, 'a', 'word', 1, 'x', 'x'])
      expect(resultRuns[1].args).toEqual([42, 'b', 'word', 0, 'q', 'r'])
    })

    it('POST with no results defaults completedAt and inserts only the session', async () => {
      mock.onRun('INSERT INTO session_history', { lastInsertRowid: 7, changes: 1 })
      const res = await handleExercise(req('POST', '/api/exercise/history', {
        total: 1, correct: 1, accuracy: 1,
      }))
      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ id: 7 })
      const sessionInsert = mock.runs.find((r) => r.sql.includes('INSERT INTO session_history'))!
      expect(typeof sessionInsert.args[3]).toBe('string')
      expect(mock.runs.some((r) => r.sql.includes('INSERT INTO session_results'))).toBe(false)
    })
  })

  it('unknown resource/method returns 404', async () => {
    const res = await handleExercise(req('DELETE', '/api/exercise/progress/e1'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('unknown resource returns 404', async () => {
    const res = await handleExercise(req('GET', '/api/exercise/bogus'))
    expect(res.status).toBe(404)
  })

  it('db error returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('SELECT * FROM exercise_progress ORDER BY', 'all')
    const res = await handleExercise(req('GET', '/api/exercise/progress'))
    expect(res.status).toBe(500)
  })
})
