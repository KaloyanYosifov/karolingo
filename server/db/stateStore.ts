import { db } from './index'

export const STATE_KEYS = ['flashcard', 'chat', 'phrases', 'settings'] as const
export type StateKey = (typeof STATE_KEYS)[number]

const HISTORY_DAYS = 30

export interface StateSnapshot {
  /** Random id of the save. After a database restore, version numbers repeat but ids do not. */
  rev: string
  data: string
}

export interface HistoryEntry {
  version: number
  savedAt: string
  size: number
}

export type SaveResult = { ok: true; rev: string } | { ok: false }

export function isStateKey(key: string): key is StateKey {
  return (STATE_KEYS as readonly string[]).includes(key)
}

function currentVersion(key: string): number {
  const row = db
    .prepare('SELECT MAX(version) AS version FROM state_snapshots WHERE key = ?')
    .get(key) as { version: number | null }
  return row.version ?? 0
}

export function listRevs(): Record<string, string> {
  const rows = db
    .prepare('SELECT key, rev, MAX(version) FROM state_snapshots GROUP BY key')
    .all() as { key: string; rev: string }[]
  return Object.fromEntries(rows.map((r) => [r.key, r.rev]))
}

export function isKnownRev(key: string, rev: string): boolean {
  return db.prepare('SELECT 1 FROM state_snapshots WHERE key = ? AND rev = ?').get(key, rev) !== null
}

export function readState(key: string): StateSnapshot | null {
  const row = db
    .prepare('SELECT rev, data FROM state_snapshots WHERE key = ? ORDER BY version DESC LIMIT 1')
    .get(key) as StateSnapshot | null
  return row ?? null
}

// Keeps the data of the highest version of each UTC day, for the newest days that have a
// snapshot. The other rows stay without data, so that the server still knows their ids.
function prune(key: string) {
  db.prepare(`
    UPDATE state_snapshots SET data = NULL
    WHERE key = $key AND data IS NOT NULL AND version NOT IN (
      SELECT MAX(version) FROM state_snapshots
      WHERE key = $key
      GROUP BY substr(saved_at, 1, 10)
      ORDER BY substr(saved_at, 1, 10) DESC
      LIMIT $days
    )
  `).run({ $key: key, $days: HISTORY_DAYS })
}

function insertSnapshot(key: string, data: string, savedAt: string): { version: number; rev: string } {
  const version = currentVersion(key) + 1
  const rev = crypto.randomUUID()
  db.prepare(
    'INSERT INTO state_snapshots (key, version, rev, data, saved_at) VALUES (?, ?, ?, ?, ?)',
  ).run(key, version, rev, data, savedAt)
  prune(key)
  return { version, rev }
}

const saveTransaction = db.transaction(
  (key: string, baseRev: string | null, data: string, savedAt: string): SaveResult => {
    if ((readState(key)?.rev ?? null) !== baseRev) return { ok: false }
    return { ok: true, rev: insertSnapshot(key, data, savedAt).rev }
  },
)

const restoreTransaction = db.transaction((key: string, version: number, savedAt: string): number | null => {
  const row = db
    .prepare('SELECT data FROM state_snapshots WHERE key = ? AND version = ? AND data IS NOT NULL')
    .get(key, version) as { data: string } | null
  if (!row) return null
  return insertSnapshot(key, row.data, savedAt).version
})

/** Saves a snapshot if baseRev is the id of the current one, or null when there is none. */
export function saveState(
  key: string,
  baseRev: string | null,
  data: string,
  now = new Date(),
): SaveResult {
  return saveTransaction.immediate(key, baseRev, data, now.toISOString())
}

export function listHistory(key: string): HistoryEntry[] {
  return db
    .prepare(`
      SELECT version, saved_at AS savedAt, length(CAST(data AS BLOB)) AS size
      FROM state_snapshots WHERE key = ? AND data IS NOT NULL ORDER BY version DESC
    `)
    .all(key) as HistoryEntry[]
}

// Returns the new version, or null if the version has no data.
export function restoreState(key: string, version: number, now = new Date()): number | null {
  return restoreTransaction.immediate(key, version, now.toISOString())
}
