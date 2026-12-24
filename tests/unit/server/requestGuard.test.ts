import { describe, it, expect } from 'vitest'
import { isRefusedRequest } from '../../../server/utils/requestGuard'

function req(method: string, site?: string): Request {
  const headers: Record<string, string> = {}
  if (site !== undefined) headers['Sec-Fetch-Site'] = site
  return new Request('http://x/api/state/flashcard', { method, headers })
}

describe('isRefusedRequest', () => {
  it.each(['POST', 'PUT', 'DELETE'])('refuses a cross-site or same-site %s', (method) => {
    expect(isRefusedRequest(req(method, 'cross-site'))).toBe(true)
    expect(isRefusedRequest(req(method, 'same-site'))).toBe(true)
  })

  it.each(['POST', 'PUT', 'DELETE'])('permits a same-origin, direct or headerless %s', (method) => {
    expect(isRefusedRequest(req(method, 'same-origin'))).toBe(false)
    expect(isRefusedRequest(req(method, 'none'))).toBe(false)
    expect(isRefusedRequest(req(method))).toBe(false)
  })

  it('permits each GET', () => {
    for (const site of ['cross-site', 'same-site', 'same-origin', 'none', undefined]) {
      expect(isRefusedRequest(req('GET', site))).toBe(false)
    }
  })
})
