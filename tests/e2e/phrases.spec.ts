import { test, expect } from './fixtures'

/**
 * /phrases — phrase cards, category filtering, search, and bookmarking.
 * Phrases are seeded client-side from src/data/phrases.json (see PhrasesView.vue),
 * so the list is deterministic without hitting the API.
 */

test.describe('phrases view', () => {
  test('lists phrase cards', async ({ page }) => {
    await page.goto('/phrases')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('heading', { name: /Colloquial Phrases/i })).toBeVisible()

    const cards = page.locator('.phrase-card')
    const total = await cards.count()
    expect(total).toBeGreaterThan(0)
    // The first known seeded phrase.
    await expect(page.locator('.phrase-german').filter({ hasText: 'Na ja' }).first()).toBeVisible()
  })

  test('category filter narrows the list', async ({ page }) => {
    await page.goto('/phrases')
    await page.waitForLoadState('networkidle')

    const cards = page.locator('.phrase-card')
    const allCount = await cards.count()
    expect(allCount).toBeGreaterThan(0)

    // Filter to a category with fewer entries than "all".
    await page.locator('.category-chip', { hasText: /^Slang$/ }).click()
    const slangCount = await cards.count()
    expect(slangCount).toBeGreaterThan(0)
    expect(slangCount).toBeLessThan(allCount)

    // Every visible card belongs to the chosen category.
    const categories = await page.locator('.phrase-card .phrase-category').allTextContents()
    for (const c of categories) {
      expect(c.trim().toLowerCase()).toBe('slang')
    }

    // Back to All restores the full list.
    await page.locator('.category-chip', { hasText: /^All$/ }).click()
    await expect.poll(async () => cards.count()).toBe(allCount)
  })

  test('search filters the list', async ({ page }) => {
    await page.goto('/phrases')
    await page.waitForLoadState('networkidle')

    const cards = page.locator('.phrase-card')
    const allCount = await cards.count()

    await page.locator('.search-input').fill('Na ja')
    await expect.poll(async () => cards.count()).toBeLessThan(allCount)
    await expect(page.locator('.phrase-german').filter({ hasText: 'Na ja' }).first()).toBeVisible()

    // Nonsense query yields the empty state.
    await page.locator('.search-input').fill('zzzzz-no-match-xyz')
    await expect(page.locator('.empty-state')).toBeVisible()

    await page.locator('.search-input').fill('')
    await expect.poll(async () => cards.count()).toBe(allCount)
  })

  test('bookmark a phrase and filter by bookmarked', async ({ page }) => {
    await page.goto('/phrases')
    await page.waitForLoadState('networkidle')

    const firstCard = page.locator('.phrase-card').first()
    const firstBtn = firstCard.getByTestId('bookmark-btn')

    // Initially not bookmarked (hollow star).
    await expect(firstBtn).not.toHaveClass(/active/)
    await firstBtn.click()
    await expect(firstBtn).toHaveClass(/active/)

    // Filter by bookmarked -> only the bookmarked card remains.
    await page.locator('.bookmark-filter').click()
    await expect(page.locator('.phrase-card')).toHaveCount(1)
    await expect(page.locator('.phrase-card .bookmark-btn')).toHaveClass(/active/)

    // Toggle the filter off -> full list returns.
    await page.locator('.bookmark-filter').click()
    await expect.poll(async () => page.locator('.phrase-card').count()).toBeGreaterThan(1)

    // Un-bookmark restores the hollow state.
    await page.locator('.phrase-card').first().getByTestId('bookmark-btn').click()
    await expect(page.locator('.phrase-card').first().getByTestId('bookmark-btn')).not.toHaveClass(
      /active/,
    )
  })
})
