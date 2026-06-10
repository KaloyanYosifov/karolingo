import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 375, height: 812 }, isMobile: true })

const routes = [
  { path: '/', name: 'Home' },
  { path: '/exercises', name: 'Exercises' },
  { path: '/chat', name: 'Chat' },
  { path: '/flashcards', name: 'Flashcards' },
  { path: '/phrases', name: 'Phrases' },
  { path: '/import', name: 'Import' },
  { path: '/settings', name: 'Settings' },
]

for (const route of routes) {
  test(`${route.name} (${route.path}) — no horizontal overflow at 375px`, async ({ page }) => {
    await page.goto(route.path)
    await page.waitForLoadState('networkidle')

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth)
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  })
}

test('bottom navigation is visible and items are tappable', async ({ page }) => {
  await page.goto('/')
  await page.waitForLoadState('networkidle')

  const bottomNav = page.locator('.bottom-nav')
  await expect(bottomNav).toBeVisible()

  const navItems = page.locator('.bottom-nav-item')
  const count = await navItems.count()
  // Count derives from App.vue's navItems (+ a Settings link); assert a stable
  // lower bound rather than an exact count so adding a destination doesn't
  // break this spec. Currently 7 (6 nav destinations + Settings).
  expect(count).toBeGreaterThanOrEqual(5)

  for (let i = 0; i < count; i++) {
    const box = await navItems.nth(i).boundingBox()
    expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
})

test('body font-size is at least 16px', async ({ page }) => {
  await page.goto('/')
  const fontSize = await page.evaluate(() => {
    const style = window.getComputedStyle(document.body)
    return parseFloat(style.fontSize)
  })
  expect(fontSize).toBeGreaterThanOrEqual(16)
})
