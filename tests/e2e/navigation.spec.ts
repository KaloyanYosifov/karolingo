import { test, expect } from './fixtures'

/**
 * App shell navigation. Uses a desktop viewport so the sidebar nav is visible
 * (the sidebar shows at >=768px, the bottom-nav below it). We navigate via the
 * nav UI rather than goto where possible, then assert a distinctive element per
 * view. Deep links are exercised with goto.
 */

test.describe('app shell navigation', () => {
  test('navigates to every route via the sidebar nav and shows the right view', async ({
    page,
  }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // Home is the landing view.
    await expect(page.getByRole('heading', { name: /German B1 Learning/i })).toBeVisible()

    const sidebar = page.locator('.sidebar')
    await expect(sidebar).toBeVisible()

    // Practice -> /exercises
    await sidebar.getByRole('link', { name: /Practice/i }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    await expect(page.locator('.exercise-view')).toBeVisible()

    // Chat -> /chat
    await sidebar.getByRole('link', { name: /Chat/i }).click()
    await expect(page).toHaveURL(/\/chat$/)
    await expect(page.locator('.chat-view')).toBeVisible()

    // Flashcards -> /flashcards
    await sidebar.getByRole('link', { name: /Flashcards/i }).click()
    await expect(page).toHaveURL(/\/flashcards$/)
    await expect(page.getByRole('heading', { name: 'Flashcards', exact: true })).toBeVisible()

    // Phrases -> /phrases
    await sidebar.getByRole('link', { name: /Phrases/i }).click()
    await expect(page).toHaveURL(/\/phrases$/)
    await expect(page.getByRole('heading', { name: /Colloquial Phrases/i })).toBeVisible()

    // Import -> /import
    await sidebar.getByRole('link', { name: /Import/i }).click()
    await expect(page).toHaveURL(/\/import$/)
    await expect(page.getByRole('heading', { name: /Import Content/i })).toBeVisible()

    // Settings -> /settings
    await sidebar.getByRole('link', { name: /Settings/i }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()

    // Back Home
    await sidebar.getByRole('link', { name: /Home/i }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { name: /German B1 Learning/i })).toBeVisible()
  })

  test('marks the current route as active in the sidebar', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const sidebar = page.locator('.sidebar')

    // Home active by default.
    await expect(sidebar.getByRole('link', { name: /Home/i })).toHaveClass(/active/)

    await sidebar.getByRole('link', { name: /Phrases/i }).click()
    await expect(page).toHaveURL(/\/phrases$/)

    const phrasesLink = sidebar.getByRole('link', { name: /Phrases/i })
    await expect(phrasesLink).toHaveClass(/active/)
    // Home is no longer active.
    await expect(sidebar.getByRole('link', { name: /Home/i })).not.toHaveClass(/active/)
  })

  test('deep link to a specific chat agent works', async ({ page }) => {
    await page.goto('/chat/herr-streng')
    await page.waitForLoadState('networkidle')

    await expect(page).toHaveURL(/\/chat\/herr-streng$/)
    await expect(page.locator('.chat-view')).toBeVisible()
    // The seeded default agent's name renders in the header.
    await expect(page.locator('.chat-header .agent-name')).toContainText('Herr Streng')
  })

  test('deep link to flashcard frenzy works', async ({ page }) => {
    await page.goto('/flashcards/frenzy')
    await page.waitForLoadState('networkidle')

    await expect(page).toHaveURL(/\/flashcards\/frenzy$/)
    await expect(page.locator('.frenzy-view')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Flashcard Frenzy/i })).toBeVisible()
  })
})
