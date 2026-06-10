import { vi } from 'vitest'

/**
 * A reusable mock for the Bun `server/db/index` module so route tests can run
 * under Node/vitest without ever loading `bun:sqlite`.
 *
 * It records every prepared SQL string and lets a test register canned results
 * keyed by a substring of the SQL (so we can stub e.g. SELECT vs INSERT).
 */
export interface PreparedCall {
  sql: string
  ran: unknown[][]
}

export interface DbMock {
  db: {
    prepare: ReturnType<typeof vi.fn>
    transaction: ReturnType<typeof vi.fn>
  }
  ensureAgent: ReturnType<typeof vi.fn>
  /** All prepared SQL strings, in order. */
  prepared: string[]
  /** Records of .run() invocations keyed by SQL substring match. */
  runs: Array<{ sql: string; args: unknown[] }>
  /** Register a result for a `.get()` call whose SQL contains `match`. */
  onGet: (match: string, value: unknown | (() => unknown)) => void
  /** Register a result for an `.all()` call whose SQL contains `match`. */
  onAll: (match: string, value: unknown[] | (() => unknown[])) => void
  /** Register a result for a `.run()` call whose SQL contains `match`. */
  onRun: (match: string, value: unknown | (() => unknown)) => void
  /** Make the next prepare/get/all/run for a matching SQL throw. */
  throwOn: (match: string, fn: 'get' | 'all' | 'run' | 'prepare') => void
  /** Clear all registered handlers, recorded SQL and run args. */
  reset: () => void
}

export function createDbMock(): DbMock {
  const getHandlers: Array<{ match: string; value: unknown | (() => unknown) }> = []
  const allHandlers: Array<{ match: string; value: unknown[] | (() => unknown[]) }> = []
  const runHandlers: Array<{ match: string; value: unknown | (() => unknown) }> = []
  const throwers: Array<{ match: string; fn: string }> = []

  const prepared: string[] = []
  const runs: Array<{ sql: string; args: unknown[] }> = []

  function resolve<T>(handlers: Array<{ match: string; value: T | (() => T) }>, sql: string, fallback: T): T {
    for (const h of handlers) {
      if (sql.includes(h.match)) {
        return typeof h.value === 'function' ? (h.value as () => T)() : h.value
      }
    }
    return fallback
  }

  function maybeThrow(sql: string, fn: string) {
    for (const t of throwers) {
      if (sql.includes(t.match) && t.fn === fn) {
        throw new Error(`db error on ${fn}: ${t.match}`)
      }
    }
  }

  const prepare = vi.fn<(...args: any[]) => any>((sql: string) => {
    prepared.push(sql)
    maybeThrow(sql, 'prepare')
    return {
      get: vi.fn<(...args: any[]) => any>((..._args: unknown[]) => {
        maybeThrow(sql, 'get')
        return resolve(getHandlers, sql, undefined)
      }),
      all: vi.fn<(...args: any[]) => any>((..._args: unknown[]) => {
        maybeThrow(sql, 'all')
        return resolve(allHandlers, sql, [])
      }),
      run: vi.fn<(...args: any[]) => any>((...args: unknown[]) => {
        runs.push({ sql, args })
        maybeThrow(sql, 'run')
        return resolve(runHandlers, sql, { lastInsertRowid: 1, changes: 1 })
      }),
    }
  })

  const transaction = vi.fn<(...args: any[]) => any>((fn: (...a: unknown[]) => unknown) => {
    return (...a: unknown[]) => fn(...a)
  })

  return {
    db: { prepare, transaction },
    ensureAgent: vi.fn<(...args: any[]) => any>(),
    prepared,
    runs,
    onGet: (match, value) => getHandlers.push({ match, value }),
    onAll: (match, value) => allHandlers.push({ match, value }),
    onRun: (match, value) => runHandlers.push({ match, value }),
    throwOn: (match, fn) => throwers.push({ match, fn }),
    reset: () => {
      getHandlers.length = 0
      allHandlers.length = 0
      runHandlers.length = 0
      throwers.length = 0
      prepared.length = 0
      runs.length = 0
    },
  }
}
