import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

type Address = { address: string; family: number }

const { lookup } = vi.hoisted(() => ({
  lookup: vi.fn<(host: string, opts: unknown) => Promise<Address[]>>(),
}))
vi.mock('node:dns', () => ({ default: { promises: { lookup } }, promises: { lookup } }))

const { publicFetch, BlockedAddressError } = await import('../../../server/utils/publicFetch')

const DNS: Record<string, Address[]> = {
  'example.com': [{ address: '93.184.216.34', family: 4 }],
  'other.example': [{ address: '2606:2800:220:1::1', family: 6 }],
  'internal.example': [{ address: '10.43.0.10', family: 4 }],
  'mixed.example': [
    { address: '93.184.216.34', family: 4 },
    { address: '192.168.1.5', family: 4 },
  ],
}

let fetchMock: ReturnType<typeof vi.fn<(input: string, init?: RequestInit) => Promise<Response>>>

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } })
}

beforeEach(() => {
  lookup.mockReset()
  lookup.mockImplementation(async (host) => {
    const found = DNS[host]
    if (!found) throw new Error(`ENOTFOUND ${host}`)
    return found
  })
  fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe('publicFetch', () => {
  it('fetches a public name that resolves to a public address', async () => {
    fetchMock.mockResolvedValueOnce(new Response('hello', { status: 200 }))
    const res = await publicFetch('https://example.com/a', {}, 1000)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('hello')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://93.184.216.34/a')
    expect(fetchMock.mock.calls[0][1]?.redirect).toBe('manual')
    expect(lookup).toHaveBeenCalledWith('example.com', expect.objectContaining({ all: true }))
  })

  it.each([
    'http://internal.example/',
    'http://mixed.example/',
    'http://100.64.0.1/',
    'http://127.0.0.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/',
    'http://[fd00::1]/',
    'http://[::ffff:10.0.0.1]/',
  ])('refuses %s before any request', async (url) => {
    await expect(publicFetch(url, {}, 1000)).rejects.toBeInstanceOf(BlockedAddressError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('connects to the checked address with the original host name for HTTP and TLS', async () => {
    fetchMock.mockResolvedValueOnce(new Response('ok', { status: 200 }))
    await publicFetch('https://example.com:8443/a?q=1', { headers: { 'User-Agent': 'test' } }, 1000)

    const [href, init] = fetchMock.mock.calls[0]
    expect(href).toBe('https://93.184.216.34:8443/a?q=1')
    const headers = new Headers(init?.headers)
    expect(headers.get('host')).toBe('example.com:8443')
    expect(headers.get('user-agent')).toBe('test')
    const tlsOptions = (init as { tls?: { serverName?: string; checkServerIdentity?: unknown } }).tls
    expect(tlsOptions?.serverName).toBe('example.com')
    expect(tlsOptions?.checkServerIdentity).toBeTypeOf('function')
    expect(lookup).toHaveBeenCalledTimes(1)
  })

  it('connects to a checked IPv6 address in brackets', async () => {
    fetchMock.mockResolvedValueOnce(new Response('v6', { status: 200 }))
    await publicFetch('http://other.example/x', {}, 1000)
    expect(fetchMock.mock.calls[0][0]).toBe('http://[2606:2800:220:1::1]/x')
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('host')).toBe('other.example')
  })

  it('refuses a redirect to a private address without a request to it', async () => {
    fetchMock.mockResolvedValueOnce(redirect('http://internal.example/admin'))
    await expect(publicFetch('https://example.com/a', {}, 1000)).rejects.toBeInstanceOf(
      BlockedAddressError,
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('follows a relative redirect on a public host', async () => {
    fetchMock
      .mockResolvedValueOnce(redirect('/b'))
      .mockResolvedValueOnce(new Response('done', { status: 200 }))
    const res = await publicFetch('https://example.com/a', {}, 1000)
    expect(await res.text()).toBe('done')
    expect(fetchMock.mock.calls[1][0]).toBe('https://93.184.216.34/b')
  })

  it('follows five redirects and refuses the sixth', async () => {
    for (let i = 0; i < 5; i++) fetchMock.mockResolvedValueOnce(redirect(`/r${i}`))
    fetchMock.mockResolvedValueOnce(new Response('ok', { status: 200 }))
    await expect(publicFetch('https://example.com/a', {}, 1000)).resolves.toHaveProperty('status', 200)

    fetchMock.mockReset()
    for (let i = 0; i < 6; i++) fetchMock.mockResolvedValueOnce(redirect(`/r${i}`))
    fetchMock.mockResolvedValueOnce(new Response('ok', { status: 200 }))
    await expect(publicFetch('https://example.com/a', {}, 1000)).rejects.toThrow(/redirect/i)
    expect(fetchMock).toHaveBeenCalledTimes(6)
  })

  it('refuses a redirect to a scheme that is not http or https', async () => {
    fetchMock.mockResolvedValueOnce(redirect('file:///etc/passwd'))
    await expect(publicFetch('https://example.com/a', {}, 1000)).rejects.toThrow(/scheme/i)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('accepts a public IPv6 address', async () => {
    fetchMock.mockResolvedValueOnce(new Response('v6', { status: 200 }))
    const res = await publicFetch('https://other.example/', {}, 1000)
    expect(res.status).toBe(200)
  })

  it('uses one timeout for all requests together', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockImplementation(async (_url, init) => {
        await new Promise((r) => setTimeout(r, 60))
        if (init?.signal?.aborted) {
          const err = new Error('aborted')
          err.name = 'AbortError'
          throw err
        }
        return redirect('/next')
      })
      const result = publicFetch('https://example.com/a', {}, 100).catch((e: Error) => e)
      await vi.advanceTimersByTimeAsync(200)
      const err = await result
      expect(err).toBeInstanceOf(Error)
      expect((err as Error).name).toBe('AbortError')
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
