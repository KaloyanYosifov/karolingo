import { describe, it, expect, beforeAll, afterAll } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

type StaticModule = typeof import('../../server/utils/static')

const parent = mkdtempSync(join(tmpdir(), 'static-test-'))
const root = join(parent, 'dist')
let serveStatic: StaticModule['serveStatic']

beforeAll(async () => {
  mkdirSync(join(root, 'assets'), { recursive: true })
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>app</title>')
  writeFileSync(join(root, 'assets', 'app-123.js'), 'console.log(1)')
  writeFileSync(join(root, 'manifest.webmanifest'), '{"name":"Karolingo"}')
  writeFileSync(join(parent, 'secret.txt'), 'top secret')
  serveStatic = (await import('../../server/utils/static')).serveStatic
})

afterAll(() => {
  rmSync(parent, { recursive: true, force: true })
})

function get(path: string, method = 'GET') {
  return serveStatic(new Request(`http://localhost${path}`, { method }), root)
}

describe('serveStatic', () => {
  it('returns index.html without cache for the root and for app routes', async () => {
    for (const path of ['/', '/flashcards/abc']) {
      const res = await get(path)
      expect(res.status).toBe(200)
      expect(res.headers.get('Cache-Control')).toBe('no-cache')
      expect(res.headers.get('Content-Type')).toContain('text/html')
      expect(await res.text()).toContain('<title>app</title>')
    }
  })

  it('returns a hashed asset with a one-year immutable cache', async () => {
    const res = await get('/assets/app-123.js')
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
    expect(await res.text()).toBe('console.log(1)')
  })

  it('returns 404 for a missing asset, not index.html', async () => {
    const res = await get('/assets/missing.js')
    expect(res.status).toBe(404)
    expect(await res.text()).not.toContain('<title>app</title>')
  })

  it('serves the manifest as application/manifest+json', async () => {
    const res = await get('/manifest.webmanifest')
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('application/manifest+json')
  })

  it('does not return a file outside the directory', async () => {
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/assets/..%2f..%2fsecret.txt']) {
      const res = await get(path)
      expect(await res.text()).not.toContain('top secret')
    }
  })

  it('returns 400 for a path that cannot be decoded', async () => {
    const res = await get('/%E0%A4%A')
    expect(res.status).toBe(400)
  })

  it('returns 405 for a POST to a page', async () => {
    const res = await get('/flashcards', 'POST')
    expect(res.status).toBe(405)
  })
})
