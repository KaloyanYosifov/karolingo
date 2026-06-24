import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Speaking trainer E2E. Real mic capture isn't available in headless Chromium, so we
 * inject a fake MediaRecorder + getUserMedia before the app loads, and mock the
 * /api/pronounce response. This exercises the real UI flow: record → score → feedback.
 */

async function fakeMedia(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class FakeMediaRecorder {
      stream: unknown
      state = 'inactive'
      mimeType = 'audio/webm'
      ondataavailable: ((e: { data: Blob }) => void) | null = null
      onstop: (() => void) | null = null
      constructor(stream: unknown) {
        this.stream = stream
      }
      start() {
        this.state = 'recording'
      }
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['x'], { type: 'audio/webm' }) })
        this.onstop?.()
      }
    }
    // @ts-expect-error override for tests
    window.MediaRecorder = FakeMediaRecorder
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    })
  })
}

async function mockPronounce(page: Page): Promise<void> {
  await page.route('**/api/pronounce', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        text: 'Hallo',
        words: [{ word: 'Hallo', start: 0, end: 0.3, probability: 0.9 }],
        segments: [{ avgLogprob: -0.2, noSpeechProb: 0.01 }],
      }),
    }),
  )
}

test.describe('speaking trainer', () => {
  test('records a line, shows feedback, and advances', async ({ page }) => {
    await fakeMedia(page)
    await mockPronounce(page)

    await page.goto('/speaking')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.speaking-card')).toBeVisible()
    await expect(page.locator('.progress')).toContainText('1 /')

    // start + stop recording
    await page.locator('.mic-btn').click()
    await page.locator('.mic-btn').click()

    // feedback renders with the per-word breakdown, score, transcript and disclaimer
    await expect(page.locator('.feedback')).toBeVisible()
    await expect(page.locator('.per-word .word').first()).toBeVisible()
    await expect(page.locator('.score-number')).toBeVisible()
    await expect(page.locator('.disclaimer')).toContainText(/intelligibility|understood you/i)
    await expect(page.locator('.transcript')).toContainText('Hallo')

    // advance to the next item
    await page.getByRole('button', { name: /Next|Finish/ }).click()
    await expect(page.locator('.progress')).toContainText('2 /')
  })

  test('is reachable from the home screen', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await page.locator('.link-card', { hasText: 'Speaking' }).click()
    await expect(page).toHaveURL(/\/speaking$/)
    await expect(page.locator('.speaking-view')).toBeVisible()
  })
})
