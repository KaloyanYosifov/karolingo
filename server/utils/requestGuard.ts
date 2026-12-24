const WRITE_METHODS = new Set(['POST', 'PUT', 'DELETE'])
const REFUSED_SITES = new Set(['cross-site', 'same-site'])

/** Reports true for a write request that another site started. */
export function isRefusedRequest(req: Request): boolean {
  if (!WRITE_METHODS.has(req.method)) return false
  return REFUSED_SITES.has(req.headers.get('sec-fetch-site') ?? '')
}
