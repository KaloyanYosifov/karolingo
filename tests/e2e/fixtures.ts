import { test as base, type Page } from '@playwright/test'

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
 * - /api/chat is NOT auto-stubbed here; tests opt in via mockChat()/mockChatOnce()
 *   for deterministic LLM behavior.
 */
export async function stubWrites(page: Page): Promise<void> {
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const method = req.method()
    const url = req.url()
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

/** Extends the base test: writes stubbed for every page in every test. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    await stubWrites(page)
    await use(page)
  },
})

export { expect } from '@playwright/test'
