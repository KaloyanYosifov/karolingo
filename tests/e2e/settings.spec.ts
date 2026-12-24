import { test, expect, type StateServer } from './fixtures'

/**
 * /settings — exercise controls, corrections toggle, preferred categories.
 *
 * The state server of the fixture starts with a settings snapshot, so the
 * tests do not depend on the development data.
 */

function putSettings(stateServer: StateServer) {
  stateServer.put('settings', {
    exerciseSessionSize: 10,
    reviewRatio: 0.3,
    preferredCategories: [],
    correctionsEnabled: true,
    pronunciationTipsEnabled: true,
  })
}

test.describe('settings view', () => {
  test('changing the session size slider updates the displayed value', async ({ page, stateServer }) => {
    putSettings(stateServer)
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()

    const sessionRow = page.locator('.setting-row', { hasText: 'Session Size' })
    const slider = sessionRow.locator('input[type="range"]')
    await slider.fill('20')
    await expect(sessionRow.locator('strong')).toHaveText('20')
  })

  test('changing the review ratio slider updates the displayed percentage', async ({ page, stateServer }) => {
    putSettings(stateServer)
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    const ratioRow = page.locator('.setting-row', { hasText: 'Review Ratio' })
    const slider = ratioRow.locator('input[type="range"]')
    await slider.fill('0.5')
    await expect(ratioRow.locator('strong')).toHaveText('50%')
  })

  test('toggling a preferred category chip flips its active state', async ({ page, stateServer }) => {
    putSettings(stateServer)
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    const chip = page.locator('.cat-chip', { hasText: /^travel$/ })
    await expect(chip).not.toHaveClass(/active/)
    await chip.click()
    await expect(chip).toHaveClass(/active/)
    await chip.click()
    await expect(chip).not.toHaveClass(/active/)
  })

  test('corrections toggle persists (exercised via the chat header control)', async ({ page, stateServer }) => {
    // The corrections setting lives in the same store; its visible toggle is the
    // chat header button. Verify it flips and survives a reload via localStorage.
    putSettings(stateServer)
    await page.goto('/chat')
    await page.waitForLoadState('networkidle')

    const toggle = page.locator('.corrections-toggle-btn')
    await expect(toggle).toContainText(/Corrections ON/i)
    await toggle.click()
    await expect(toggle).toContainText(/Corrections OFF/i)

    await page.reload()
    await page.waitForLoadState('networkidle')
    await expect(page.locator('.corrections-toggle-btn')).toContainText(/Corrections OFF/i)
  })

  test('session size, review ratio and category persist across reload', async ({ page, stateServer }) => {
    putSettings(stateServer)
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    await page.locator('.setting-row', { hasText: 'Session Size' }).locator('input[type="range"]').fill('25')
    await page.locator('.setting-row', { hasText: 'Review Ratio' }).locator('input[type="range"]').fill('0.45')
    await page.locator('.cat-chip', { hasText: /^food$/ }).click()

    await expect(page.locator('.setting-row', { hasText: 'Session Size' }).locator('strong')).toHaveText('25')

    await page.reload()
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.setting-row', { hasText: 'Session Size' }).locator('strong')).toHaveText('25')
    await expect(page.locator('.setting-row', { hasText: 'Review Ratio' }).locator('strong')).toHaveText('45%')
    await expect(page.locator('.cat-chip', { hasText: /^food$/ })).toHaveClass(/active/)
  })
})
