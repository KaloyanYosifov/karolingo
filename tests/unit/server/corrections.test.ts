import { describe, it, expect, vi, beforeEach } from 'vitest'

// Use vi.hoisted so these refs exist when the hoisted vi.mock factory runs.
const { run, get, all, prepare, transaction, ensureAgent } = vi.hoisted(() => {
  const run = vi.fn<(...args: any[]) => any>()
  const get = vi.fn<(...args: any[]) => any>()
  const all = vi.fn<(...args: any[]) => any>()
  const prepare = vi.fn<(...args: any[]) => any>(() => ({ run, get, all }))
  const transaction = vi.fn<(...args: any[]) => any>((fn: (...args: any[]) => any) => fn)
  const ensureAgent = vi.fn<(...args: any[]) => any>()
  return { run, get, all, prepare, transaction, ensureAgent }
})

vi.mock('../../../server/db/index', () => ({
  db: { prepare, transaction },
  ensureAgent,
}))

import { handleCorrections } from '../../../server/routes/corrections'

function makeRequest(method: string, body?: unknown): Request {
  return new Request('http://localhost/api/corrections', {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

beforeEach(() => {
  run.mockReset()
  get.mockReset()
  all.mockReset()
  prepare.mockClear()
  transaction.mockClear()
  ensureAgent.mockClear()
  prepare.mockReturnValue({ run, get, all })
  transaction.mockImplementation((fn: (...args: any[]) => any) => fn)
})

describe('handleCorrections GET', () => {
  it('groups errors by payload (IN(...) branch)', async () => {
    // First .all() = joined rows; second .all() = errors
    all
      .mockReturnValueOnce([
        {
          payload_id: 1, has_errors: 1, overall_feedback: 'fb',
          message_id: 10, agent_id: 'a1', role: 'user', content: 'hi', timestamp: 't', corrections_status: 'resolved',
        },
        {
          payload_id: 2, has_errors: 0, overall_feedback: '',
          message_id: 11, agent_id: 'a1', role: 'user', content: 'ok', timestamp: 't2', corrections_status: 'resolved',
        },
      ])
      .mockReturnValueOnce([
        { id: 100, payload_id: 1, original: 'o', corrected: 'c', explanation: 'e', category: 'cat', start_index: 0, end_index: 3 },
      ])

    const res = await handleCorrections(makeRequest('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({ payloadId: 1, hasErrors: true, overallFeedback: 'fb' })
    expect(data[0].message).toMatchObject({ id: 10, agentId: 'a1' })
    expect(data[0].errors).toHaveLength(1)
    expect(data[0].errors[0]).toMatchObject({ original: 'o', startIndex: 0, endIndex: 3 })
    expect(data[1].errors).toEqual([])
    // The errors query was run with the payload ids
    expect(all).toHaveBeenLastCalledWith(1, 2)
  })

  it('handles empty rows (no payloadIds, skips IN branch)', async () => {
    all.mockReturnValueOnce([])
    const res = await handleCorrections(makeRequest('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toEqual([])
    // Only the join query ran; the errors query was skipped.
    expect(all).toHaveBeenCalledTimes(1)
  })
})

describe('handleCorrections POST', () => {
  it('inserts message/payload/errors, chains lastInsertRowid, calls ensureAgent', async () => {
    run
      .mockReturnValueOnce({ lastInsertRowid: 42 }) // message
      .mockReturnValueOnce({ lastInsertRowid: 7 }) // payload
      .mockReturnValue({ lastInsertRowid: 0 }) // errors

    const res = await handleCorrections(
      makeRequest('POST', {
        agentId: 'a1',
        agentName: 'Herr Streng',
        messageContent: 'Ich bin gut',
        role: 'user',
        timestamp: 'ts',
        payload: {
          hasErrors: true,
          overallFeedback: 'fb',
          errors: [
            { original: 'gut', corrected: 'gut', explanation: 'e', category: 'c', startIndex: 1, endIndex: 4 },
          ],
        },
      }),
    )
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data).toEqual({ msgId: 42, payloadId: 7 })
    expect(ensureAgent).toHaveBeenCalledWith('a1', 'Herr Streng')
    // message insert, payload insert (chained on msgId=42), one error insert
    expect(run).toHaveBeenCalledWith(42, 1, 'fb')
    expect(run).toHaveBeenCalledWith(7, 'gut', 'gut', 'e', 'c', 1, 4)
  })

  it('skips ensureAgent when no agentId and skips errors loop when none', async () => {
    run
      .mockReturnValueOnce({ lastInsertRowid: 1 })
      .mockReturnValueOnce({ lastInsertRowid: 2 })

    const res = await handleCorrections(
      makeRequest('POST', { messageContent: 'x', payload: { hasErrors: false } }),
    )
    expect(res.status).toBe(201)
    expect(ensureAgent).not.toHaveBeenCalled()
    // only message + payload inserts, no error inserts
    expect(run).toHaveBeenCalledTimes(2)
    // defaults applied: agent null, role 'user', payload feedback ''
    expect(run.mock.calls[0]).toEqual([null, 'user', 'x', expect.any(String), 'resolved'])
    expect(run.mock.calls[1]).toEqual([1, 0, ''])
  })
})

describe('handleCorrections fallback', () => {
  it('returns 404 for unsupported method', async () => {
    const res = await handleCorrections(makeRequest('DELETE'))
    expect(res.status).toBe(404)
  })
})
