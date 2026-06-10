import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handleSentences } = await import('../../../server/routes/sentences')

function req(method: string, path = 'http://x/api/sentences', body?: unknown): Request {
  return new Request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('handleSentences', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  it('GET maps rows and JSON-parses alternatives/words/distractors', async () => {
    mock.onAll('SELECT * FROM sentences', [
      {
        id: 's-1',
        english: 'I go home.',
        german: 'Ich gehe nach Hause.',
        alternatives: JSON.stringify(['Ich gehe heim.']),
        words_json: JSON.stringify(['Ich', 'gehe']),
        distractors_json: JSON.stringify(['du']),
        category: 'daily',
        grammar_focus: 'verbs',
        difficulty: 2,
        source: 'seed',
      },
    ])
    const res = await handleSentences(req('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data[0]).toEqual({
      id: 's-1',
      english: 'I go home.',
      german: 'Ich gehe nach Hause.',
      alternatives: ['Ich gehe heim.'],
      words: ['Ich', 'gehe'],
      distractors: ['du'],
      category: 'daily',
      grammarFocus: 'verbs',
      difficulty: 2,
      source: 'seed',
    })
  })

  it('GET leaves alternatives/grammarFocus undefined when null', async () => {
    mock.onAll('SELECT * FROM sentences', [
      { id: 's-2', english: 'a', german: 'b', alternatives: null, words_json: '[]', distractors_json: '[]', category: null, grammar_focus: null, difficulty: 1, source: 'seed' },
    ])
    const data = await (await handleSentences(req('GET'))).json()
    expect(data[0].alternatives).toBeUndefined()
    expect(data[0].grammarFocus).toBeUndefined()
    expect(data[0].words).toEqual([])
  })

  it('POST applies defaults, generates id, returns 201', async () => {
    mock.onGet('SELECT * FROM sentences WHERE id', {
      id: 's-9', english: 'Hi', german: 'Hallo', alternatives: null, words_json: '[]', distractors_json: '[]', category: null, grammar_focus: null, difficulty: 1, source: 'manual',
    })
    const res = await handleSentences(req('POST', 'http://x/api/sentences', { english: 'Hi', german: 'Hallo' }))
    expect(res.status).toBe(201)
    const insert = mock.runs.find((r) => r.sql.includes('INSERT INTO sentences'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(String(p.$id)).toMatch(/^s-\d+$/)
    expect(p.$difficulty).toBe(1)
    expect(p.$source).toBe('manual')
    expect(p.$wordsJson).toBe('[]')
    expect(p.$distractorsJson).toBe('[]')
    expect(p.$alternatives).toBeNull()
  })

  it('POST serializes provided arrays and id', async () => {
    mock.onGet('SELECT * FROM sentences WHERE id', { id: 'c', english: 'a', german: 'b', words_json: '[]', distractors_json: '[]', difficulty: 3, source: 'x' })
    await handleSentences(req('POST', 'http://x/api/sentences', {
      id: 'c', english: 'a', german: 'b', alternatives: ['z'], words: ['w'], distractors: ['d'], category: 'cat', grammarFocus: 'gf', difficulty: 3, source: 'x',
    }))
    const insert = mock.runs.find((r) => r.sql.includes('INSERT INTO sentences'))!
    const p = insert.args[0] as Record<string, unknown>
    expect(p.$id).toBe('c')
    expect(p.$alternatives).toBe(JSON.stringify(['z']))
    expect(p.$wordsJson).toBe(JSON.stringify(['w']))
    expect(p.$distractorsJson).toBe(JSON.stringify(['d']))
    expect(p.$grammarFocus).toBe('gf')
  })

  it('DELETE removes by id and returns 204', async () => {
    const res = await handleSentences(req('DELETE', 'http://x/api/sentences/s-1'))
    expect(res.status).toBe(204)
    expect(mock.runs.find((r) => r.sql.includes('DELETE FROM sentences'))!.args[0]).toBe('s-1')
  })

  it('unknown method returns 404', async () => {
    const res = await handleSentences(req('PATCH'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('db error returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('SELECT * FROM sentences', 'all')
    const res = await handleSentences(req('GET'))
    expect(res.status).toBe(500)
  })
})
