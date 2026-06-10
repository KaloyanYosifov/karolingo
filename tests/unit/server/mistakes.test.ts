import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handleMistakes } = await import('../../../server/routes/mistakes')

function req(method: string, path = 'http://x/api/mistakes', body?: unknown): Request {
  return new Request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

const row = {
  id: 'm-1',
  agent_id: 'a-1',
  mistake: 'der Haus',
  correction: 'das Haus',
  rule: 'gender',
  category: 'articles',
  timestamp: '2026-01-01T00:00:00.000Z',
  reviewed_count: 2,
}

describe('handleMistakes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  it('GET (no agentId) lists all and maps to camelCase', async () => {
    mock.onAll('SELECT * FROM mistakes ORDER BY', [row])
    const res = await handleMistakes(req('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data[0]).toEqual({
      id: 'm-1',
      agentId: 'a-1',
      mistake: 'der Haus',
      correction: 'das Haus',
      rule: 'gender',
      category: 'articles',
      timestamp: '2026-01-01T00:00:00.000Z',
      reviewedCount: 2,
    })
    // no agent filter -> plain query
    expect(mock.prepared.some((s) => s.includes('WHERE agent_id = ?'))).toBe(false)
  })

  it('GET with agentId query filters by agent', async () => {
    mock.onAll('WHERE agent_id = ?', [row])
    const res = await handleMistakes(req('GET', 'http://x/api/mistakes?agentId=a-1'))
    expect(res.status).toBe(200)
    expect(mock.prepared.some((s) => s.includes('WHERE agent_id = ?'))).toBe(true)
  })

  it('POST calls ensureAgent with (agentId, agentName) when present', async () => {
    mock.onGet('SELECT * FROM mistakes WHERE id', row)
    const res = await handleMistakes(req('POST', 'http://x/api/mistakes', {
      agentId: 'a-1', agentName: 'Herr Streng', mistake: 'der Haus', correction: 'das Haus',
    }))
    expect(res.status).toBe(201)
    expect(mock.ensureAgent).toHaveBeenCalledWith('a-1', 'Herr Streng')
  })

  it('POST does NOT call ensureAgent when agentId absent; applies defaults', async () => {
    mock.onGet('SELECT * FROM mistakes WHERE id', { ...row, agent_id: null })
    await handleMistakes(req('POST', 'http://x/api/mistakes', { mistake: 'x', correction: 'y' }))
    expect(mock.ensureAgent).not.toHaveBeenCalled()
    const insert = mock.runs.find((r) => r.sql.includes('INSERT OR IGNORE INTO mistakes'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(String(p.$id)).toMatch(/^m-\d+$/)
    expect(p.$agentId).toBeNull()
    expect(p.$reviewedCount).toBe(0)
    expect(typeof p.$timestamp).toBe('string')
  })

  it('POST uses provided id, timestamp and reviewedCount', async () => {
    mock.onGet('SELECT * FROM mistakes WHERE id', row)
    await handleMistakes(req('POST', 'http://x/api/mistakes', {
      id: 'm-x', mistake: 'x', correction: 'y', rule: 'r', category: 'c', timestamp: '2025-01-01', reviewedCount: 5,
    }))
    const insert = mock.runs.find((r) => r.sql.includes('INSERT OR IGNORE INTO mistakes'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(p.$id).toBe('m-x')
    expect(p.$timestamp).toBe('2025-01-01')
    expect(p.$reviewedCount).toBe(5)
  })

  it('DELETE removes by id and returns 204', async () => {
    const res = await handleMistakes(req('DELETE', 'http://x/api/mistakes/m-1'))
    expect(res.status).toBe(204)
    expect(mock.runs.find((r) => r.sql.includes('DELETE FROM mistakes'))!.args[0]).toBe('m-1')
  })

  it('unknown method returns 404', async () => {
    const res = await handleMistakes(req('PATCH'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('db error returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('SELECT * FROM mistakes ORDER BY', 'all')
    const res = await handleMistakes(req('GET'))
    expect(res.status).toBe(500)
  })
})
