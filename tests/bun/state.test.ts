import { describe, it, expect, beforeAll, afterAll } from 'bun:test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const dataDir = mkdtempSync(join(tmpdir(), 'state-test-'))
process.env.DATA_DIR = dataDir

type StateRoutes = typeof import('../../server/routes/state')
type StateStore = typeof import('../../server/db/stateStore')

let handleState: StateRoutes['handleState']
let store: StateStore

beforeAll(async () => {
  handleState = (await import('../../server/routes/state')).handleState
  store = await import('../../server/db/stateStore')
})

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true })
})

function get(path: string) {
  return handleState(new Request(`http://localhost${path}`))
}

function put(path: string, body: unknown) {
  return handleState(
    new Request(`http://localhost${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

function day(n: number, hour = 12) {
  return new Date(Date.UTC(2026, 0, 1 + n, hour))
}

describe('state routes', () => {
  const data = JSON.stringify({ cards: { a: 1 } })

  it('returns an empty object for an empty database', async () => {
    const res = await get('/api/state')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({})
  })

  it('saves the first version and reads it back', async () => {
    const res = await put('/api/state/flashcard', { baseVersion: 0, data })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ version: 1 })

    const read = await get('/api/state/flashcard')
    expect(read.status).toBe(200)
    expect(await read.json()).toEqual({ data, version: 1 })

    const all = await get('/api/state')
    expect(await all.json()).toEqual({ flashcard: 1 })
  })

  it('refuses a save from an old version', async () => {
    const res = await put('/api/state/flashcard', { baseVersion: 0, data: '{"other":true}' })
    expect(res.status).toBe(409)
    expect((await res.json()).version).toBe(1)

    const read = await get('/api/state/flashcard')
    expect(await read.json()).toEqual({ data, version: 1 })
  })

  it('saves from the current version', async () => {
    const res = await put('/api/state/flashcard', { baseVersion: 1, data })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ version: 2 })
  })

  it('returns 400 for invalid requests', async () => {
    const cases: [string, unknown][] = [
      ['/api/state/exercise', { baseVersion: 0, data }],
      ['/api/state/chat', { baseVersion: -1, data }],
      ['/api/state/chat', { baseVersion: 1.5, data }],
      ['/api/state/chat', { baseVersion: 0, data: { cards: [] } }],
      ['/api/state/chat', { baseVersion: 0, data: '{not json' }],
    ]
    for (const [path, body] of cases) {
      const res = await put(path, body)
      expect(res.status).toBe(400)
    }
    expect((await get('/api/state/exercise')).status).toBe(400)
  })

  it('returns 404 for a valid key without a snapshot', async () => {
    expect((await get('/api/state/phrases')).status).toBe(404)
  })
})

describe('state store', () => {
  it('keeps only the last version of each day', () => {
    store.saveState('chat', 0, '"a"', day(0, 9))
    store.saveState('chat', 1, '"b"', day(0, 10))
    store.saveState('chat', 2, '"c"', day(0, 11))
    store.saveState('chat', 3, '"d"', day(1))

    expect(store.listHistory('chat').map((h) => h.version)).toEqual([4, 3])
  })

  it('keeps the newest 30 days', () => {
    for (let i = 0; i < 32; i++) {
      expect(store.saveState('phrases', i, `${i}`, day(i))).toEqual({ ok: true, version: i + 1 })
    }

    const versions = store.listHistory('phrases').map((h) => h.version)
    expect(versions).toHaveLength(30)
    expect(versions[0]).toBe(32)
    expect(versions.at(-1)).toBe(3)
    expect(store.readState('phrases')).toEqual({ version: 32, data: '31' })
  })

  it('restores an older version as a new version', () => {
    store.saveState('settings', 0, '"old"', day(0))
    store.saveState('settings', 1, '"new"', day(1))

    expect(store.restoreState('settings', 1, day(2))).toBe(3)
    expect(store.readState('settings')).toEqual({ version: 3, data: '"old"' })
  })
})
