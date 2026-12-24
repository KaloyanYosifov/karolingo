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

  let first = ''

  it('saves the first snapshot and reads it back', async () => {
    const res = await put('/api/state/flashcard', { baseRev: null, data })
    expect(res.status).toBe(200)
    first = (await res.json()).rev
    expect(first).toMatch(/^[0-9a-f-]{36}$/)

    const read = await get('/api/state/flashcard')
    expect(read.status).toBe(200)
    expect(await read.json()).toEqual({ data, rev: first, known: true })

    const all = await get('/api/state')
    expect(await all.json()).toEqual({ flashcard: first })
  })

  it('refuses a save that does not start from the current snapshot', async () => {
    for (const baseRev of [null, 'other']) {
      const res = await put('/api/state/flashcard', { baseRev, data: '{"other":true}' })
      expect(res.status).toBe(409)
    }
    const read = await get('/api/state/flashcard')
    expect(await read.json()).toEqual({ data, rev: first, known: true })
  })

  it('gives each save a new id and remembers the ids of removed snapshots', async () => {
    const res = await put('/api/state/flashcard', { baseRev: first, data })
    expect(res.status).toBe(200)
    const { rev } = await res.json()
    expect(rev).not.toBe(first)
    expect(store.listHistory('flashcard')).toHaveLength(1)

    const known = await get(`/api/state/flashcard?base=${first}`)
    expect(await known.json()).toEqual({ data, rev, known: true })
    const unknown = await get('/api/state/flashcard?base=from-a-lost-database')
    expect(await unknown.json()).toEqual({ data, rev, known: false })
  })

  it('returns 400 for invalid requests', async () => {
    const cases: [string, unknown][] = [
      ['/api/state/exercise', { baseRev: null, data }],
      ['/api/state/chat', { baseRev: 1, data }],
      ['/api/state/chat', { baseRev: '', data }],
      ['/api/state/chat', { baseRev: null, data: { cards: [] } }],
      ['/api/state/chat', { baseRev: null, data: '{not json' }],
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
  function save(key: string, data: string, now: Date) {
    const result = store.saveState(key, store.readState(key)?.rev ?? null, data, now)
    expect(result.ok).toBe(true)
  }

  it('keeps only the last version of each day', () => {
    save('chat', '"a"', day(0, 9))
    save('chat', '"b"', day(0, 10))
    save('chat', '"c"', day(0, 11))
    save('chat', '"d"', day(1))

    expect(store.listHistory('chat').map((h) => h.version)).toEqual([4, 3])
  })

  it('keeps the newest 30 days', () => {
    for (let i = 0; i < 32; i++) save('phrases', `${i}`, day(i))

    const versions = store.listHistory('phrases').map((h) => h.version)
    expect(versions).toHaveLength(30)
    expect(versions[0]).toBe(32)
    expect(versions.at(-1)).toBe(3)
    expect(store.readState('phrases')?.data).toBe('31')
  })

  it('restores an older version as a new version', () => {
    save('settings', '"old"', day(0))
    save('settings', '"new"', day(1))
    const before = store.readState('settings')!.rev

    expect(store.restoreState('settings', 1, day(2))).toBe(3)
    expect(store.readState('settings')!.data).toBe('"old"')
    expect(store.readState('settings')!.rev).not.toBe(before)
  })

  it('does not restore a version that is removed', () => {
    expect(store.restoreState('chat', 1)).toBeNull()
  })
})
