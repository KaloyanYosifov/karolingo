import { db } from './index'

export const STATE_KEYS = ['flashcard', 'chat', 'phrases', 'settings'] as const
export type StateKey = (typeof STATE_KEYS)[number]

const HISTORY_DAYS = 30

export interface StateSnapshot {
  version: number
  data: string
}

export interface HistoryEntry {
  version: number
  savedAt: string
  size: number
}

export type SaveResult = { ok: true; version: number } | { ok: false; version: number }

export function isStateKey(key: string): key is StateKey {
  return (STATE_KEYS as readonly string[]).includes(key)
}

function currentVersion(key: string): number {
  const row = db
    .prepare('SELECT MAX(version) AS version FROM state_snapshots WHERE key = ?')
    .get(key) as { version: number | null }
  return row.version ?? 0
}

export function listVersions(): Record<string, number> {
  const rows = db
    .prepare('SELECT key, MAX(version) AS version FROM state_snapshots GROUP BY key')
    .all() as { key: string; version: number }[]
  return Object.fromEntries(rows.map((r) => [r.key, r.version]))
}

export function readState(key: string): StateSnapshot | null {
  const row = db
    .prepare('SELECT version, data FROM state_snapshots WHERE key = ? ORDER BY version DESC LIMIT 1')
    .get(key) as StateSnapshot | null
  return row ?? null
}

// Keeps the highest version of each UTC day, for the newest days that have a snapshot.
function prune(key: string) {
  db.prepare(`
    DELETE FROM state_snapshots
    WHERE key = $key AND version NOT IN (
      SELECT MAX(version) FROM state_snapshots
      WHERE key = $key
      GROUP BY substr(saved_at, 1, 10)
      ORDER BY substr(saved_at, 1, 10) DESC
      LIMIT $days
    )
  `).run({ $key: key, $days: HISTORY_DAYS })
}

function insertVersion(key: string, baseVersion: number, data: string, savedAt: string): SaveResult {
  const current = currentVersion(key)
  if (current !== baseVersion) return { ok: false, version: current }

  const version = current + 1
  db.prepare('INSERT INTO state_snapshots (key, version, data, saved_at) VALUES (?, ?, ?, ?)').run(
    key,
    version,
    data,
    savedAt,
  )
  prune(key)
  return { ok: true, version }
}

const saveTransaction = db.transaction(insertVersion)

const restoreTransaction = db.transaction((key: string, version: number, savedAt: string): number | null => {
  const row = db
    .prepare('SELECT data FROM state_snapshots WHERE key = ? AND version = ?')
    .get(key, version) as { data: string } | null
  if (!row) return null
  const result = insertVersion(key, currentVersion(key), row.data, savedAt)
  return result.version
})

export function saveState(key: string, baseVersion: number, data: string, now = new Date()): SaveResult {
  return saveTransaction.immediate(key, baseVersion, data, now.toISOString())
}

export function listHistory(key: string): HistoryEntry[] {
  return db
    .prepare(`
      SELECT version, saved_at AS savedAt, length(CAST(data AS BLOB)) AS size
      FROM state_snapshots WHERE key = ? ORDER BY version DESC
    `)
    .all(key) as HistoryEntry[]
}

// Returns the new version, or null if the version does not exist.
export function restoreState(key: string, version: number, now = new Date()): number | null {
  return restoreTransaction.immediate(key, version, now.toISOString())
}
