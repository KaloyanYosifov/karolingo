import dns from 'node:dns'
import { BlockList, isIP } from 'node:net'
import tls from 'node:tls'

const MAX_REDIRECTS = 5
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

export class BlockedAddressError extends Error {
  constructor(host: string) {
    super(`Blocked private address for ${host}`)
    this.name = 'BlockedAddressError'
  }
}

const blocked = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4')
}
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv6')
}

/** Returns the IPv4 address inside an IPv4-mapped IPv6 address, in dotted or hex form. */
function mappedIPv4(address: string): string | null {
  const m = /^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/i.exec(address)
  if (!m) return null
  if (m[1]) return m[1]
  const hi = parseInt(m[2], 16)
  const lo = parseInt(m[3], 16)
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.')
}

function isBlockedAddress(address: string): boolean {
  const v4 = mappedIPv4(address)
  if (v4) return blocked.check(v4, 'ipv4')
  const family = isIP(address)
  if (family === 4) return blocked.check(address, 'ipv4')
  if (family === 6) return blocked.check(address, 'ipv6')
  return true
}

/** Returns a checked public address of the URL host. */
async function resolvePublicAddress(url: URL): Promise<string> {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(host)
    ? [host]
    : (await dns.promises.lookup(host, { all: true })).map((a) => a.address)
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
    throw new BlockedAddressError(host)
  }
  return addresses[0]
}

// A second DNS lookup in fetch can return a different address, so connect to the
// checked address. Bun takes the Host header and tls.serverName for SNI and the certificate.
function pinnedRequest(url: URL, address: string, init: RequestInit): [string, RequestInit] {
  const target = new URL(url.href)
  target.hostname = isIP(address) === 6 ? `[${address}]` : address
  const headers = new Headers(init.headers)
  headers.set('Host', url.host)
  const pinned: RequestInit & { tls?: object } = { ...init, headers }
  if (url.protocol === 'https:' && !isIP(url.hostname.replace(/^\[|\]$/g, ''))) {
    const serverName = url.hostname
    pinned.tls = {
      serverName,
      checkServerIdentity: (_host: string, cert: tls.PeerCertificate) =>
        tls.checkServerIdentity(serverName, cert),
    }
  }
  return [target.href, pinned]
}

/** Fetches a URL and refuses each request or redirect to a private address. */
export async function publicFetch(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let current = new URL(url)
    for (let redirects = 0; ; redirects++) {
      if (current.protocol !== 'http:' && current.protocol !== 'https:') {
        throw new Error(`Unsupported scheme in redirect: ${current.protocol}`)
      }
      const address = await resolvePublicAddress(current)
      const [href, pinned] = pinnedRequest(current, address, init)
      const response = await fetch(href, {
        ...pinned,
        redirect: 'manual',
        signal: controller.signal,
      })
      const location = response.headers.get('location')
      if (!REDIRECT_STATUSES.has(response.status) || !location) return response

      await response.body?.cancel()
      if (redirects >= MAX_REDIRECTS) throw new Error('Too many redirects')
      current = new URL(location, current)
    }
  } finally {
    clearTimeout(timeout)
  }
}
