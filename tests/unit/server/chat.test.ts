import { describe, it, expect, vi, beforeEach } from 'vitest'

const runClaude = vi.fn()
vi.mock('../../../server/utils/claude', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../server/utils/claude')>()
  return { ...actual, runClaude: (...args: unknown[]) => runClaude(...args) }
})

const { handleChat } = await import('../../../server/routes/chat')
const { ClaudeError } = await import('../../../server/utils/claude')

function makeRequest(body: unknown, raw = false): Request {
  return new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

const userMsg = [{ role: 'user', content: 'hi' }]

beforeEach(() => {
  runClaude.mockReset()
})

describe('handleChat', () => {
  it('returns 400 for invalid JSON', async () => {
    const res = await handleChat(makeRequest('{ not json', true))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/invalid json/i)
  })

  it('returns 400 when messages array missing', async () => {
    const res = await handleChat(makeRequest({ foo: 'bar' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/messages/i)
  })

  it('returns 400 when messages is not an array', async () => {
    const res = await handleChat(makeRequest({ messages: 'nope' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when no message has a role and string content', async () => {
    const res = await handleChat(makeRequest({ messages: [{ role: 'user' }] }))
    expect(res.status).toBe(400)
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('returns an OpenAI-style JSON completion when stream is not set', async () => {
    runClaude.mockResolvedValue('Hallo!')
    const res = await handleChat(makeRequest({ messages: userMsg }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      choices: [{ message: { role: 'assistant', content: 'Hallo!' } }],
    })
  })

  it('passes system messages as the system prompt', async () => {
    runClaude.mockResolvedValue('ok')
    await handleChat(
      makeRequest({ messages: [{ role: 'system', content: 'Be strict.' }, ...userMsg] }),
    )
    expect(runClaude.mock.calls[0][0]).toMatchObject({ system: 'Be strict.', prompt: 'hi' })
  })

  it('streams text deltas as SSE and ends with [DONE]', async () => {
    runClaude.mockImplementation(async ({ onText }: { onText: (t: string) => void }) => {
      onText('Hal')
      onText('lo')
      return 'Hallo'
    })
    const res = await handleChat(makeRequest({ messages: userMsg, stream: true }))
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/event-stream')
    const body = await res.text()
    expect(body).toContain('data: {"choices":[{"delta":{"content":"Hal"}}]}')
    expect(body).toContain('data: {"choices":[{"delta":{"content":"lo"}}]}')
    expect(body.trim().endsWith('data: [DONE]')).toBe(true)
  })

  it('returns a general error when a stream fails before the first token', async () => {
    const err = new ClaudeError('Not logged in')
    runClaude.mockRejectedValue(err)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await handleChat(makeRequest({ messages: userMsg, stream: true }))
    expect(res.status).toBe(502)
    expect((await res.json()).error).toBe('LLM unavailable')
    expect(log).toHaveBeenCalledWith('[chat]', err)
    log.mockRestore()
  })

  it('returns 504 when Claude times out', async () => {
    runClaude.mockRejectedValue(new ClaudeError('Claude timed out', true))
    const res = await handleChat(makeRequest({ messages: userMsg }))
    expect(res.status).toBe(504)
    expect((await res.json()).error).toMatch(/timeout/i)
  })

  it('returns 502 on other Claude errors', async () => {
    runClaude.mockRejectedValue(new Error('spawn claude ENOENT'))
    const res = await handleChat(makeRequest({ messages: userMsg }))
    expect(res.status).toBe(502)
  })
})
