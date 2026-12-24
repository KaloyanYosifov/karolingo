import { test, expect } from './fixtures'

test.describe('installable app', () => {
  test('links a manifest that the browser can install', async ({ page }) => {
    await page.goto('/')

    const link = page.locator('link[rel="manifest"]')
    await expect(link).toHaveAttribute('crossorigin', 'use-credentials')
    const href = await link.getAttribute('href')
    expect(href).toBeTruthy()

    const manifestRes = await page.request.get(new URL(href!, page.url()).href)
    expect(manifestRes.status()).toBe(200)
    const manifest = await manifestRes.json()
    expect(manifest.name).toBe('Karolingo')
    expect(manifest.start_url).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons).toHaveLength(3)

    for (const icon of manifest.icons as { src: string }[]) {
      const res = await page.request.get(new URL(icon.src, page.url()).href)
      expect(res.status(), icon.src).toBe(200)
      expect(res.headers()['content-type'], icon.src).toMatch(/^image\//)
    }
  })

  test('registers no service worker', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    const registrations = await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistrations()).length,
    )
    expect(registrations).toBe(0)
  })
})
