import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createDbMock } from './dbMock'

const mock = createDbMock()
vi.mock('../../../server/db/index', () => ({ db: mock.db, ensureAgent: mock.ensureAgent }))

const { handleWords } = await import('../../../server/routes/words')

function req(method: string, path = 'http://x/api/words', body?: unknown): Request {
  return new Request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('handleWords', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.reset()
  })

  it('GET maps rows to camelCase and JSON-parses tags', async () => {
    mock.onAll('SELECT * FROM words', [
      {
        id: 'w-1',
        german: 'Hund',
        english: 'dog',
        part_of_speech: 'noun',
        gender: 'der',
        plural: 'Hunde',
        example_sentence: 'Der Hund bellt.',
        example_translation: 'The dog barks.',
        category: 'animals',
        level: 'B1',
        tags: JSON.stringify(['pet', 'animal']),
        source: 'seed',
      },
    ])
    const res = await handleWords(req('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data[0]).toEqual({
      id: 'w-1',
      german: 'Hund',
      english: 'dog',
      partOfSpeech: 'noun',
      gender: 'der',
      plural: 'Hunde',
      exampleSentence: 'Der Hund bellt.',
      exampleTranslation: 'The dog barks.',
      category: 'animals',
      level: 'B1',
      tags: ['pet', 'animal'],
      source: 'seed',
    })
  })

  it('GET leaves tags undefined when null', async () => {
    mock.onAll('SELECT * FROM words', [
      { id: 'w-2', german: 'x', english: 'y', part_of_speech: 'noun', tags: null, level: 'B1', source: 'seed' },
    ])
    const res = await handleWords(req('GET'))
    const data = await res.json()
    expect(data[0].tags).toBeUndefined()
    expect(data[0].gender).toBeUndefined()
  })

  it('POST applies defaults, generates id, returns 201', async () => {
    const created = {
      id: 'w-99',
      german: 'Katze',
      english: 'cat',
      part_of_speech: 'noun',
      gender: null,
      plural: null,
      example_sentence: null,
      example_translation: null,
      category: null,
      level: 'B1',
      tags: null,
      source: 'manual',
    }
    mock.onGet('SELECT * FROM words WHERE id', created)
    const res = await handleWords(req('POST', 'http://x/api/words', { german: 'Katze', english: 'cat', partOfSpeech: 'noun' }))
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.id).toBe('w-99')
    expect(data.source).toBe('manual')
    expect(data.level).toBe('B1')

    // verify the INSERT run got defaults and a generated id
    const insertRun = mock.runs.find((r) => r.sql.includes('INSERT INTO words'))
    expect(insertRun).toBeTruthy()
    const params = insertRun!.args[0] as Record<string, unknown>
    expect(String(params.$id)).toMatch(/^w-\d+$/)
    expect(params.$level).toBe('B1')
    expect(params.$source).toBe('manual')
    expect(params.$tags).toBeNull()
  })

  it('POST stringifies provided tags and uses provided id', async () => {
    mock.onGet('SELECT * FROM words WHERE id', { id: 'custom', german: 'a', english: 'b', part_of_speech: 'noun', level: 'A1', source: 'import' })
    await handleWords(req('POST', 'http://x/api/words', { id: 'custom', german: 'a', english: 'b', partOfSpeech: 'noun', tags: ['t1'], level: 'A1', source: 'import' }))
    const insertRun = mock.runs.find((r) => r.sql.includes('INSERT INTO words'))!
    const params = insertRun.args[0] as Record<string, unknown>
    expect(params.$id).toBe('custom')
    expect(params.$tags).toBe(JSON.stringify(['t1']))
  })

  it('DELETE removes by id and returns 204', async () => {
    const res = await handleWords(req('DELETE', 'http://x/api/words/w-1'))
    expect(res.status).toBe(204)
    const delRun = mock.runs.find((r) => r.sql.includes('DELETE FROM words'))!
    expect(delRun.args[0]).toBe('w-1')
  })

  it('unknown method returns 404 Not found', async () => {
    const res = await handleWords(req('PATCH'))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Not found' })
  })

  it('DELETE without id falls through to 404', async () => {
    const res = await handleWords(req('DELETE', 'http://x/api/words'))
    expect(res.status).toBe(404)
  })

  it('db error is caught by the route wrapper and returns 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mock.throwOn('SELECT * FROM words', 'all')
    const res = await handleWords(req('GET'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Internal server error' })
  })
})
