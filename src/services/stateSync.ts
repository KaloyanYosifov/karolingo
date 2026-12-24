import { reactive } from 'vue'
import type { Pinia, StoreGeneric } from 'pinia'
import { ApiError, apiGet, apiPut } from '@/services/api'
import { STATE_KEYS, type StateKey } from '@/services/backup'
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
  version: number
}

interface KeySync {
  key: StateKey
  store: StoreGeneric
  /** Server version that the store state is based on. */
  version: number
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

export const syncStatus = reactive({ failed: false, conflict: false })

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

const getVersions = () => withTimeout(apiGet<Partial<Record<StateKey, number>>>('/api/state'))
const getSnapshot = (key: StateKey) => withTimeout(apiGet<Snapshot>(`/api/state/${key}`))

function readEntry(key: StateKey): { version: number; dirty: boolean } | null {
  try {
    const raw = localStorage.getItem(`sync:${key}`)
    if (raw === null) return null
    const entry = JSON.parse(raw) as { version?: unknown; dirty?: unknown }
    if (typeof entry.version !== 'number' || typeof entry.dirty !== 'boolean') return null
    return { version: entry.version, dirty: entry.dirty }
  } catch {
    return null
  }
}

// The persistence plugin drops storage errors. If the store data in localStorage is not the
// current state, an entry makes old data look synced, so remove it and load the server copy at start.
function writeEntry(s: KeySync, data = serialize(s)) {
  if (localStorage.getItem(s.key) !== data) {
    try {
      localStorage.setItem(s.key, data)
    } catch {
      localStorage.removeItem(`sync:${s.key}`)
      return
    }
  }
  localStorage.setItem(`sync:${s.key}`, JSON.stringify({ version: s.version, dirty: s.dirty }))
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

function applySnapshot(s: KeySync, snap: Snapshot) {
  keepOldRaw(s)
  clearTimeout(s.timer)
  replaceStore(s, snap.data)
  s.version = snap.version
  s.dirty = false
  writeEntry(s)
}

async function saveKey(s: KeySync): Promise<void> {
  if (!s.dirty) return
  clearTimeout(s.timer)
  const data = serialize(s)
  s.sent.add(hash(data))
  let version: number
  try {
    const res = await withTimeout(
      apiPut<{ version: number }>(`/api/state/${s.key}`, { baseVersion: s.version, data }),
    )
    version = res.version
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) return resolveConflict(s)
    throw err
  }
  s.version = version
  s.synced = data
  s.sent.clear()
  s.oldRaw = null
  s.dirty = serialize(s) !== data
  writeEntry(s)
  syncStatus.failed = false
  if (s.dirty) return saveKey(s)
}

async function resolveConflict(s: KeySync): Promise<void> {
  const snap = await getSnapshot(s.key)
  const local = serialize(s)
  // The server has this tab's data if a save succeeded but its answer got lost.
  if (s.sent.has(hash(snap.data)) || snap.data === local) {
    s.version = snap.version
    s.synced = snap.data
    s.sent.clear()
    s.dirty = local !== snap.data
    writeEntry(s)
    if (s.dirty) return saveKey(s)
    return
  }
  applySnapshot(s, snap)
  syncStatus.conflict = true
}

async function checkKey(s: KeySync, serverVersion: number): Promise<void> {
  // A server version below the local one means that the server lost data, for example after a restore.
  if (serverVersion < s.version || serverVersion === 0) {
    s.version = serverVersion
    s.dirty = true
    writeEntry(s)
    return saveKey(s)
  }
  if (s.dirty) return saveKey(s)
  if (serverVersion === s.version) return
  keepOldRaw(s)
  const snap = await getSnapshot(s.key)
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
    const versions = await getVersions()
    const results = await Promise.allSettled(
      [...syncs.values()].map((s) => enqueue(s, () => checkKey(s, versions[s.key] ?? 0))),
    )
    if (results.some((r) => r.status === 'rejected')) throw new Error('Check failed')
    syncStatus.failed = false
  } catch {
    markFailed()
  }
}

/** Gets the server versions, applies newer snapshots and saves dirty keys. */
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

/** Replaces a store with a raw serialized state and saves it over the current server version. */
export function replaceState(key: StateKey, raw: string): Promise<void> {
  const s = syncs.get(key)
  if (!s) return Promise.reject(new Error('State sync has not started'))
  return enqueue(s, async () => {
    const versions = await getVersions()
    replaceStore(s, raw)
    s.version = versions[key] ?? 0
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
      version: entry?.version ?? 0,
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
