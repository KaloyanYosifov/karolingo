import { reactive } from 'vue'
import type { Pinia, StoreGeneric } from 'pinia'
import { ApiError, apiGet, apiPut } from '@/services/api'
import { BEFORE_RESTORE, STATE_KEYS, type StateKey } from '@/services/backup'
import { mapSetSerializer, reviveMapsAndSets } from '@/stores/persistSerializer'
import { useFlashcardStore } from '@/stores/flashcard'
import { useChatStore } from '@/stores/chat'
import { usePhraseStore } from '@/stores/phrases'
import { useSettingsStore } from '@/stores/settings'

const SAVE_DELAY_MS = 1000
const RETRY_DELAY_MS = 10_000
const START_TIMEOUT_MS = 5000
const REQUEST_TIMEOUT_MS = 30_000

const MAPS_AND_SETS: Record<StateKey, { maps?: string[]; sets?: string[] }> = {
  flashcard: { maps: ['decks', 'cards'] },
  chat: { maps: ['agents', 'agentMemories'] },
  phrases: { sets: ['bookmarks'] },
  settings: {},
}

interface Snapshot {
  data: string
  rev: string
  /** False if the server does not know the base id, for example after a database restore. */
  known: boolean
}

interface KeySync {
  key: StateKey
  store: StoreGeneric
  /** Id of the server snapshot that the store state is based on. */
  rev: string | null
  /** The store has changes that the server does not have. */
  dirty: boolean
  /** Serialized state at the last load or save. */
  synced: string
  /** Hashes of the strings that this tab sent since the last answer from the server. */
  sent: Set<number>
  /** Raw browser data from before the first sync, which needs a copy before it is replaced. */
  oldRaw: string | null
  applying: boolean
  timer: ReturnType<typeof setTimeout> | undefined
  queue: Promise<void>
}

export const syncStatus = reactive({ failed: false, conflict: false, restored: false })

const syncs = new Map<StateKey, KeySync>()
let checking: Promise<void> | null = null
let retryTimer: ReturnType<typeof setTimeout> | undefined

const serialize = (s: KeySync) => mapSetSerializer.serialize(s.store.$state)

// cyrb53: a fast 53-bit string hash.
function hash(text: string): number {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Request timed out')), REQUEST_TIMEOUT_MS)
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

const getRevs = () => withTimeout(apiGet<Partial<Record<StateKey, string>>>('/api/state'))
const getSnapshot = (s: KeySync) =>
  withTimeout(apiGet<Snapshot>(`/api/state/${s.key}${s.rev === null ? '' : `?base=${s.rev}`}`))

function readEntry(key: StateKey): { rev: string | null; dirty: boolean } | null {
  try {
    const raw = localStorage.getItem(`sync:${key}`)
    if (raw === null) return null
    const entry = JSON.parse(raw) as { rev?: unknown; dirty?: unknown }
    if (entry.rev !== null && typeof entry.rev !== 'string') return null
    if (typeof entry.dirty !== 'boolean') return null
    return { rev: entry.rev, dirty: entry.dirty }
  } catch {
    return null
  }
}

// The persistence plugin drops storage errors. If the store data or the entry in localStorage is
// not current, old data looks synced, so remove the entry and load the server copy at start.
function writeEntry(s: KeySync, data = serialize(s)) {
  try {
    if (localStorage.getItem(s.key) !== data) localStorage.setItem(s.key, data)
    localStorage.setItem(`sync:${s.key}`, JSON.stringify({ rev: s.rev, dirty: s.dirty }))
  } catch {
    localStorage.removeItem(`sync:${s.key}`)
  }
}

/** Copies the browser data from before the first sync to pre-sync:<key>. Throws if the copy fails. */
function keepOldRaw(s: KeySync) {
  if (s.oldRaw === null) return
  const copyKey = `pre-sync:${s.key}`
  if (localStorage.getItem(copyKey) === null) localStorage.setItem(copyKey, s.oldRaw)
  s.oldRaw = null
}

/** Runs one job at a time for each key, so that loads and saves of a key do not overlap. */
function enqueue(s: KeySync, job: () => Promise<void>): Promise<void> {
  const run = s.queue.then(job)
  s.queue = run.catch(() => {})
  return run
}

function markFailed() {
  syncStatus.failed = true
  if (retryTimer === undefined) {
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      void check()
    }, RETRY_DELAY_MS)
  }
}

// The object form of $patch merges Map values and keeps deleted entries.
function replaceStore(s: KeySync, data: string) {
  const value = mapSetSerializer.deserialize(data) as Record<string, unknown>
  s.applying = true
  try {
    s.store.$patch((state) => {
      Object.assign(state, value)
      reviveMapsAndSets(state, MAPS_AND_SETS[s.key])
    })
  } finally {
    s.applying = false
  }
  s.synced = serialize(s)
  s.sent.clear()
  s.oldRaw = null
}

/** Replaces the store with a server snapshot. Throws, and replaces nothing, if a copy fails. */
function applySnapshot(s: KeySync, snap: Snapshot) {
  keepOldRaw(s)
  const local = serialize(s)
  if (!snap.known && snap.data !== local) {
    localStorage.setItem(BEFORE_RESTORE + s.key, local)
    syncStatus.restored = true
  }
  clearTimeout(s.timer)
  replaceStore(s, snap.data)
  s.rev = snap.rev
  s.dirty = false
  writeEntry(s)
}

async function saveKey(s: KeySync): Promise<void> {
  if (!s.dirty) return
  clearTimeout(s.timer)
  const data = serialize(s)
  s.sent.add(hash(data))
  let rev: string
  try {
    const res = await withTimeout(
      apiPut<{ rev: string }>(`/api/state/${s.key}`, { baseRev: s.rev, data }),
    )
    rev = res.rev
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) return resolveConflict(s)
    throw err
  }
  s.rev = rev
  s.synced = data
  s.sent.clear()
  s.oldRaw = null
  s.dirty = serialize(s) !== data
  writeEntry(s)
  syncStatus.failed = false
  if (s.dirty) return saveKey(s)
}

async function resolveConflict(s: KeySync): Promise<void> {
  const snap = await getSnapshot(s)
  const local = serialize(s)
  // The server has this tab's data if a save succeeded but its answer got lost.
  if (s.sent.has(hash(snap.data)) || snap.data === local) {
    s.rev = snap.rev
    s.synced = snap.data
    s.sent.clear()
    s.dirty = local !== snap.data
    writeEntry(s)
    if (s.dirty) return saveKey(s)
    return
  }
  applySnapshot(s, snap)
  if (snap.known) syncStatus.conflict = true
}

async function checkKey(s: KeySync, serverRev: string | null): Promise<void> {
  if (serverRev === null) {
    s.rev = null
    s.dirty = true
    writeEntry(s)
    return saveKey(s)
  }
  if (s.dirty) return saveKey(s)
  if (serverRev === s.rev) return
  keepOldRaw(s)
  const snap = await getSnapshot(s)
  // A change during the download goes through the save, so that a 409 shows the conflict.
  if (s.dirty || serialize(s) !== s.synced) {
    s.dirty = true
    writeEntry(s)
    return saveKey(s)
  }
  applySnapshot(s, snap)
}

async function runCheck() {
  clearTimeout(retryTimer)
  retryTimer = undefined
  try {
    const revs = await getRevs()
    const results = await Promise.allSettled(
      [...syncs.values()].map((s) => enqueue(s, () => checkKey(s, revs[s.key] ?? null))),
    )
    if (results.some((r) => r.status === 'rejected')) throw new Error('Check failed')
    syncStatus.failed = false
  } catch {
    markFailed()
  }
}

/** Gets the current server ids, applies newer snapshots and saves dirty keys. */
function check(): Promise<void> {
  checking ??= runCheck().finally(() => {
    checking = null
  })
  return checking
}

function save(s: KeySync): Promise<void> {
  return enqueue(s, () => saveKey(s)).catch((err: unknown) => {
    markFailed()
    throw err
  })
}

// The persistence plugin has just written the store to localStorage. Write the entry
// each time too, so that the stored data and entry come from the same tab.
function onChange(s: KeySync) {
  if (s.applying) return
  const data = serialize(s)
  if (data === s.synced) {
    writeEntry(s, data)
    return
  }
  s.dirty = true
  writeEntry(s, data)
  clearTimeout(s.timer)
  s.timer = setTimeout(() => void save(s).catch(() => {}), SAVE_DELAY_MS)
}

/** Saves all dirty keys now. Rejects if a save fails. */
export async function saveNow(): Promise<void> {
  const results = await Promise.allSettled([...syncs.values()].map(save))
  const failure = results.find((r) => r.status === 'rejected')
  if (failure) throw new Error('Not saved', { cause: failure.reason })
}

/** Replaces a store with a raw serialized state and saves it over the current server snapshot. */
export function replaceState(key: StateKey, raw: string): Promise<void> {
  const s = syncs.get(key)
  if (!s) return Promise.reject(new Error('State sync has not started'))
  return enqueue(s, async () => {
    const revs = await getRevs()
    replaceStore(s, raw)
    s.rev = revs[key] ?? null
    s.dirty = true
    writeEntry(s)
    clearTimeout(s.timer)
    s.timer = setTimeout(() => void save(s).catch(() => {}), SAVE_DELAY_MS)
  })
}

/** Loads the server state into the synced stores and keeps them in sync. Resolves after 5 seconds at most. */
export async function startStateSync(pinia: Pinia): Promise<void> {
  // Read before the stores exist, because the persistence plugin rewrites these keys.
  const oldRaw = Object.fromEntries(STATE_KEYS.map((key) => [key, localStorage.getItem(key)]))
  const stores: Record<StateKey, StoreGeneric> = {
    flashcard: useFlashcardStore(pinia),
    chat: useChatStore(pinia),
    phrases: usePhraseStore(pinia),
    settings: useSettingsStore(pinia),
  }

  for (const key of STATE_KEYS) {
    // An entry without browser data describes data that is gone, for example after a reset.
    const entry = oldRaw[key] === null ? null : readEntry(key)
    const s: KeySync = {
      key,
      store: stores[key],
      rev: entry?.rev ?? null,
      dirty: entry?.dirty ?? false,
      synced: '',
      sent: new Set(),
      oldRaw: entry === null ? (oldRaw[key] ?? null) : null,
      applying: false,
      timer: undefined,
      queue: Promise.resolve(),
    }
    s.synced = serialize(s)
    syncs.set(key, s)
    s.store.$subscribe(() => onChange(s), { detached: true })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void saveNow().catch(() => {})
    else void check()
  })
  window.addEventListener('online', () => void check())

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      syncStatus.failed = true
      resolve()
    }, START_TIMEOUT_MS)
  })
  await Promise.race([check(), timeout])
  clearTimeout(timer)
}
