import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handlePhrases } = await import('../../../server/routes/phrases')

function req(method: string, path = 'http://x/api/phrases', body?: unknown): Request {
  return new Request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

const phraseRow = {
  id: 'p-1',
  german: 'Na ja',
  literal_translation: 'Well yes',
  meaning: 'So-so',
  usage_context: 'casual',
  example_sentence: 'Na ja, geht so.',
  example_translation: 'Well, so-so.',
  category: 'reactions',
  source: 'seed',
  bookmarked: 1,
}

describe('handlePhrases', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  it('GET maps rows and computes bookmarked boolean', async () => {
    mock.onAll('FROM phrases p', [phraseRow])
    const res = await handlePhrases(req('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data[0]).toEqual({
      id: 'p-1',
      german: 'Na ja',
      literalTranslation: 'Well yes',
      meaning: 'So-so',
      usageContext: 'casual',
      exampleSentence: 'Na ja, geht so.',
      exampleTranslation: 'Well, so-so.',
      category: 'reactions',
      source: 'seed',
      bookmarked: true,
    })
  })

  it('POST applies defaults, generates id, returns 201 with bookmarked false', async () => {
    mock.onGet('SELECT p.*, 0 as bookmarked', { ...phraseRow, id: 'p-9', bookmarked: 0 })
    const res = await handlePhrases(req('POST', 'http://x/api/phrases', { german: 'Hallo' }))
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.bookmarked).toBe(false)
    const insert = mock.runs.find((r) => r.sql.includes('INSERT INTO phrases'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(String(p.$id)).toMatch(/^p-\d+$/)
    expect(p.$source).toBe('manual')
    expect(p.$meaning).toBeNull()
  })

  it('POST uses provided id and fields', async () => {
    mock.onGet('SELECT p.*, 0 as bookmarked', { ...phraseRow, id: 'mine', bookmarked: 0 })
    await handlePhrases(req('POST', 'http://x/api/phrases', { id: 'mine', german: 'X', meaning: 'm', source: 'imp' }))
    const insert = mock.runs.find((r) => r.sql.includes('INSERT INTO phrases'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(p.$id).toBe('mine')
    expect(p.$meaning).toBe('m')
    expect(p.$source).toBe('imp')
  })

  it('DELETE removes by id and returns 204', async () => {
    const res = await handlePhrases(req('DELETE', 'http://x/api/phrases/p-1'))
    expect(res.status).toBe(204)
    expect(mock.runs.find((r) => r.sql.includes('DELETE FROM phrases'))!.args[0]).toBe('p-1')
  })

  it('bookmark toggle: adds bookmark when none exists', async () => {
    mock.onGet('SELECT phrase_id FROM phrase_bookmarks', undefined)
    const res = await handlePhrases(req('POST', 'http://x/api/phrases/p-1/bookmark'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ bookmarked: true })
    expect(mock.prepared.some((s) => s.includes('INSERT INTO phrase_bookmarks'))).toBe(true)
  })

  it('bookmark toggle: removes bookmark when it exists', async () => {
    mock.onGet('SELECT phrase_id FROM phrase_bookmarks', { phrase_id: 'p-1' })
    const res = await handlePhrases(req('POST', 'http://x/api/phrases/p-1/bookmark'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ bookmarked: false })
    expect(mock.runs.some((r) => r.sql.includes('DELETE FROM phrase_bookmarks'))).toBe(true)
  })

  it('unknown method returns 404', async () => {
    const res = await handlePhrases(req('PATCH'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('db error returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('FROM phrases p', 'all')
    const res = await handlePhrases(req('GET'))
    expect(res.status).toBe(500)
  })
})
