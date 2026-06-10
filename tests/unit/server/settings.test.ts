import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handleSettings } = await import('../../../server/routes/settings')

function req(method: string, body?: unknown): Request {
  return new Request('http://x/api/settings', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

const settingsRow = {
  exercise_session_size: 10,
  review_ratio: 0.3,
  preferred_categories: JSON.stringify(['daily', 'travel']),
  active_agent_id: 'herr-streng',
  corrections_enabled: 1,
}

describe('handleSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  it('GET maps the row to camelCase with parsed categories', async () => {
    mock.onGet('SELECT * FROM settings', settingsRow)
    const res = await handleSettings(req('GET'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      exerciseSessionSize: 10,
      reviewRatio: 0.3,
      preferredCategories: ['daily', 'travel'],
      activeAgentId: 'herr-streng',
      correctionsEnabled: true,
    })
  })

  it('GET returns empty categories array when null and false when disabled', async () => {
    mock.onGet('SELECT * FROM settings', { ...settingsRow, preferred_categories: null, corrections_enabled: 0 })
    const data = await (await handleSettings(req('GET'))).json()
    expect(data.preferredCategories).toEqual([])
    expect(data.correctionsEnabled).toBe(false)
  })

  it('PUT passes COALESCE params and returns the updated row', async () => {
    mock.onGet('SELECT * FROM settings', { ...settingsRow, exercise_session_size: 20 })
    const res = await handleSettings(req('PUT', {
      exerciseSessionSize: 20,
      reviewRatio: 0.5,
      preferredCategories: ['x'],
      activeAgentId: 'frau-nett',
      correctionsEnabled: false,
    }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.exerciseSessionSize).toBe(20)

    const update = mock.runs.find((r) => r.sql.includes('UPDATE settings SET'))!
    const p = update.args[0] as Record<string, unknown>
    expect(p.$exerciseSessionSize).toBe(20)
    expect(p.$reviewRatio).toBe(0.5)
    expect(p.$preferredCategories).toBe(JSON.stringify(['x']))
    expect(p.$activeAgentId).toBe('frau-nett')
    expect(p.$correctionsEnabled).toBe(0)
  })

  it('PUT sends nulls for omitted fields (COALESCE keeps existing)', async () => {
    mock.onGet('SELECT * FROM settings', settingsRow)
    await handleSettings(req('PUT', {}))
    const update = mock.runs.find((r) => r.sql.includes('UPDATE settings SET'))!
    const p = update.args[0] as Record<string, unknown>
    expect(p.$exerciseSessionSize).toBeNull()
    expect(p.$reviewRatio).toBeNull()
    expect(p.$preferredCategories).toBeNull()
    expect(p.$activeAgentId).toBeNull()
    expect(p.$correctionsEnabled).toBeNull()
  })

  it('PUT with correctionsEnabled true maps to 1', async () => {
    mock.onGet('SELECT * FROM settings', settingsRow)
    await handleSettings(req('PUT', { correctionsEnabled: true }))
    const update = mock.runs.find((r) => r.sql.includes('UPDATE settings SET'))!
    expect((update.args[0] as Record<string, unknown>).$correctionsEnabled).toBe(1)
  })

  it('unknown method returns 404', async () => {
    const res = await handleSettings(req('DELETE'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('db error returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('SELECT * FROM settings', 'get')
    const res = await handleSettings(req('GET'))
    expect(res.status).toBe(500)
  })
})
