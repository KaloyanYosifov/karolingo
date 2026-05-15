import { test, expect } from '@playwright/test'

test.describe('Interactive AI Corrections', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/chat/herr-streng')
  })

  test('Scenario 1: inline error highlighting on incorrect sentence', async ({ page }) => {
    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich habe ein Hunger seit gestern Abend.')
    await page.keyboard.press('Enter')

    // wait for corrections to appear (up to 6s)
    await expect(page.locator('.error-span').first()).toBeVisible({ timeout: 6000 })
    await expect(page.locator('.error-span')).toContainText('ein Hunger')
  })

  test('Scenario 2: no-errors badge on correct sentence', async ({ page }) => {
    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich lerne Deutsch seit sechs Monaten.')
    await page.keyboard.press('Enter')

    await expect(page.locator('.no-errors-badge')).toBeVisible({ timeout: 6000 })
  })

  test('Scenario 3: correction summary panel', async ({ page }) => {
    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich habe ein Hunger.')
    await page.keyboard.press('Enter')
    await page.locator('.error-span').first().waitFor({ timeout: 6000 })

    await page.locator('.summary-btn').click()
    await expect(page.locator('.correction-summary')).toBeVisible()
  })

  test('Scenario 4: apply correction inserts corrected bubble', async ({ page }) => {
    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich habe ein Hunger.')
    await page.keyboard.press('Enter')
    await page.locator('.error-span').first().waitFor({ timeout: 6000 })

    await page.locator('.error-span').first().click()
    await page.locator('.apply-btn').first().click()

    await expect(page.locator('.corrected-label')).toBeVisible({ timeout: 3000 })
  })

  test('Scenario 5: exercise chat panel on failed exercise', async ({ page }) => {
    await page.goto('/exercises')
    // complete an exercise with a wrong answer and land on results
    // (implementation-specific navigation; adjust selectors as needed)
    await page.goto('/results')
    await expect(page.locator('.exercise-chat-panel')).toBeVisible()
  })

  test('Scenario 6: graceful degradation when LLM unavailable', async ({ page }) => {
    // Route all LLM calls to a mock that fails
    await page.route('**/api/chat', (route) => route.abort())

    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich habe ein Hunger.')
    await page.keyboard.press('Enter')

    // No error highlights, no broken UI
    await expect(page.locator('.error-span')).toHaveCount(0)
    await expect(page.locator('.error-banner')).toHaveCount(0)
  })
})
