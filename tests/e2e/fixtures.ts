import { test as base, type BrowserContext, type Page, type Route } from '@playwright/test'

/**
 * Build an OpenAI-style SSE body for the streamed /api/chat responses
 * the frontend's chatCompletion() reader consumes.
 */
export function sseBody(text: string): string {
  const chunks = text.match(/.{1,8}/gs) ?? []
  const lines = chunks.map((c) =>
    `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`,
  )
  return lines.join('') + 'data: [DONE]\n\n'
}

/** Correction payload the chat view's analyzeCorrections() expects, as raw LLM output. */
export function correctionJson(payload: {
  errors: Array<{
    original: string
    corrected: string
    explanation: string
    category: string
    startIndex: number
    endIndex: number
  }>
  overallFeedback?: string
}): string {
  return JSON.stringify({
    errors: payload.errors,
    hasErrors: payload.errors.length > 0,
    overallFeedback: payload.overallFeedback ?? 'Weiter so!',
  })
}

/**
 * Make the app hermetic for E2E:
 * - All mutating /api calls (POST/PUT/DELETE) are stubbed with success responses
 *   so test runs never write to the real dev database. GETs pass through.
 * - /api/health reports voice as available, because the voice tests mock
 *   transcription and the host can lack Whisper.
 * - /api/chat is NOT auto-stubbed here; tests opt in via mockChat()/mockChatOnce()
 *   for deterministic LLM behavior.
 */
export async function stubWrites(page: Page): Promise<void> {
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const method = req.method()
    const url = req.url()
    if (method === 'GET' && new URL(url).pathname === '/api/health') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, voice: true }),
      })
    }
    if (method === 'GET' || url.includes('/api/chat')) {
      return route.fallback()
    }
    if (method === 'DELETE') {
      return route.fulfill({ status: 204, body: '' })
    }
    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true }),
    })
  })
}

/**
 * Mock every /api/chat call with a streamed reply. The chat view fires two kinds
 * of /api/chat requests: the agent reply (system prompt = agent persona) and the
 * corrections analysis (system prompt contains "correction engine"). The handler
 * inspects the request to answer each appropriately.
 */
export async function mockChat(
  page: Page,
  opts: {
    reply?: string
    corrections?: string // raw LLM text for the corrections call (JSON string)
  } = {},
): Promise<void> {
  const reply = opts.reply ?? 'Hallo! Wie geht es dir heute?'
  const corrections = opts.corrections ?? correctionJson({ errors: [] })

  await page.route('**/api/chat', async (route) => {
    const body = route.request().postDataJSON() as {
      messages?: Array<{ role: string; content: string }>
    }
    const system = body?.messages?.find((m) => m.role === 'system')?.content ?? ''
    const isCorrections = system.includes('correction engine')
    const isSummary = system.includes('summarizing')
    const text = isCorrections ? corrections : isSummary ? 'Kurze Zusammenfassung.' : reply
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseBody(text),
    })
  })
}

const STATE_KEYS = ['flashcard', 'chat', 'phrases', 'settings']

/**
 * In-memory copy of the /api/state routes, with the same rules as the
 * server. Without it, the app loads and saves the real development data.
 */
export class StateServer {
  readonly snapshots = new Map<string, { rev: string; data: string }>()
  private readonly revs = new Set<string>()
  /** When true, each state request gets a 503. */
  failing = false

  /** Saves a snapshot with a new id, as another device does. */
  put(key: string, state: unknown): void {
    this.save(key, JSON.stringify(state))
  }

  /** Puts a state back as a database from a backup does: the later ids are unknown. */
  restoreDatabase(key: string, data: string): void {
    this.revs.clear()
    this.save(key, data)
  }

  private save(key: string, data: string): string {
    const rev = crypto.randomUUID()
    this.revs.add(rev)
    this.snapshots.set(key, { rev, data })
    return rev
  }

  /** Parses a stored snapshot. Maps and Sets stay in their serialized form. */
  read(key: string): unknown {
    const snap = this.snapshots.get(key)
    return snap ? JSON.parse(snap.data) : undefined
  }

  async attach(target: Page | BrowserContext): Promise<void> {
    await target.route(
      (url) => url.pathname === '/api/state' || url.pathname.startsWith('/api/state/'),
      (route) => this.handle(route),
    )
  }

  private async handle(route: Route): Promise<void> {
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (this.failing) return json(503, { error: 'Unavailable' })

    const req = route.request()
    const url = new URL(req.url())
    const key = url.pathname.split('/')[3]
    if (key === undefined) {
      return json(200, Object.fromEntries([...this.snapshots].map(([k, s]) => [k, s.rev])))
    }
    if (!STATE_KEYS.includes(key)) return json(400, { error: 'Unknown state key' })

    if (req.method() === 'GET') {
      const snap = this.snapshots.get(key)
      if (!snap) return json(404, { error: 'No snapshot' })
      const base = url.searchParams.get('base')
      return json(200, { ...snap, known: base === null || this.revs.has(base) })
    }
    const { baseRev, data } = req.postDataJSON() as { baseRev: unknown; data: unknown }
    if (baseRev !== null && (typeof baseRev !== 'string' || baseRev === '')) {
      return json(400, { error: 'baseRev must be null or a snapshot id' })
    }
    if (typeof data !== 'string') return json(400, { error: 'data must be a JSON string' })
    if (baseRev !== (this.snapshots.get(key)?.rev ?? null)) {
      return json(409, { error: 'Version conflict' })
    }
    return json(200, { rev: this.save(key, data) })
  }
}

/** Extends the base test: writes stubbed and a fresh state server for every page. */
export const test = base.extend<{ page: Page; stateServer: StateServer }>({
  // Playwright requires an object pattern as the first argument of a fixture.
  // oxlint-disable-next-line no-empty-pattern
  stateServer: async ({}, use) => {
    await use(new StateServer())
  },
  page: async ({ page, stateServer }, use) => {
    await stubWrites(page)
    await stateServer.attach(page)
    await use(page)
  },
})

export { expect } from '@playwright/test'
