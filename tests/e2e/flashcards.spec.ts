import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

// The app seeds ~3 default decks (~700 cards, all due) into the Pinia store on
// first visit to /flashcards. Seeding can take a moment, so we always wait for
// the deck cards to render before asserting on them.
async function gotoFlashcards(page: import('@playwright/test').Page) {
  await page.goto('/flashcards')
  await expect(page.locator('.deck-card').first()).toBeVisible({ timeout: 15000 })
}

// Real mic capture isn't available in headless Chromium, so inject a fake
// MediaRecorder + getUserMedia before the app loads (mirrors speaking.spec.ts).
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

// The synonym-judge and coaching-tip calls stream from /api/chat. Stub it with an
// immediate [DONE] so scoring isn't gated on a live LLM (feedback shows at once).
async function mockChat(page: Page): Promise<void> {
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: 'data: [DONE]\n\n',
    }),
  )
}

test.describe('Flashcards', () => {
  test('seeded decks appear with due counts', async ({ page }) => {
    await gotoFlashcards(page)

    const list = page.locator('.deck-list')
    await expect(list).toContainText('Everyday Verbs')
    await expect(list).toContainText('Colloquial Phrases')
    await expect(list).toContainText('Essential Vocabulary')

    // All seeded cards are due immediately, so every deck shows a due badge.
    const badges = page.locator('[data-testid="due-badge"]')
    expect(await badges.count()).toBeGreaterThanOrEqual(3)
    await expect(page.locator('.due-summary')).toContainText('cards due for review')
  })

  test('create a new deck and delete it', async ({ page }) => {
    await gotoFlashcards(page)

    const before = await page.locator('.deck-card').count()

    await page.locator('.btn-create').click()
    const editor = page.locator('.deck-editor')
    await expect(editor).toBeVisible()

    const deckName = `E2E Test Deck ${Date.now()}`
    await editor.locator('input[placeholder="e.g. B1 Vocabulary"]').fill(deckName)
    await editor.locator('.btn-save').click()

    // Saving a brand new deck routes into its review view; go back to the list.
    await gotoFlashcards(page)
    await expect(page.locator('.deck-list')).toContainText(deckName)
    expect(await page.locator('.deck-card').count()).toBe(before + 1)

    // Delete the new deck via the row's ✕ button.
    const newCard = page.locator('.deck-card', { hasText: deckName })
    await newCard.locator('.btn-delete').click()

    await expect(page.locator('.deck-list')).not.toContainText(deckName)
    expect(await page.locator('.deck-card').count()).toBe(before)
  })

  test('review flow: flip card, rate it, advance to next', async ({ page }) => {
    await gotoFlashcards(page)

    // Open the first deck's review view.
    await page.locator('.deck-card').first().click()
    await expect(page).toHaveURL(/\/flashcards\/[^/]+$/)

    const card = page.locator('.flashcard')
    await expect(card).toBeVisible()
    await expect(card).not.toHaveClass(/flipped/)

    // Capture the "X / Y" counter before reviewing.
    const counter = page.locator('.progress-text')
    await expect(counter).toHaveText(/^1 \//)

    // Flip the card, then rate it "Good".
    await page.locator('.flashcard-wrapper').click()
    await expect(card).toHaveClass(/flipped/)
    await expect(page.locator('[data-testid="review-good"]')).toBeVisible()
    await page.locator('[data-testid="review-good"]').click()

    // Next card should be presented (counter advances, fresh unflipped card).
    await expect(counter).toHaveText(/^2 \//)
    await expect(page.locator('.flashcard')).not.toHaveClass(/flipped/)
  })
})

test.describe('Flashcard Speak', () => {
  test('speak a deck: record, see feedback + score, advance to next', async ({ page }) => {
    await fakeMedia(page)
    await mockPronounce(page)
    await mockChat(page)

    await gotoFlashcards(page)

    // Launch Speak on the first deck (all seeded cards are due, so it's enabled).
    const firstSpeak = page.locator('.deck-card').first().locator('.btn-speak')
    await expect(firstSpeak).toBeEnabled()
    await firstSpeak.click()
    await expect(page).toHaveURL(/\/flashcards\/[^/]+\/speak$/)

    // Recall card with the mic; progress starts at 1.
    await expect(page.locator('.speaking-card')).toBeVisible()
    await expect(page.locator('.progress-text')).toHaveText(/^1 \//)

    // Record (start + stop) -> feedback with per-word breakdown, score, transcript.
    await page.locator('.mic-btn').click()
    await page.locator('.mic-btn').click()
    await expect(page.locator('.feedback')).toBeVisible()
    await expect(page.locator('.score-number')).toBeVisible()
    await expect(page.locator('.transcript')).toContainText('Hallo')

    // Next auto-grades the card and advances to the next due card.
    await page.getByRole('button', { name: /Next|Finish/ }).click()
    await expect(page.locator('.progress-text')).toHaveText(/^2 \//)
  })

  test('Speak button is disabled for a deck with no due cards', async ({ page }) => {
    await gotoFlashcards(page)

    // Create an empty deck (no cards => 0 due) and confirm its Speak button is off.
    await page.locator('.btn-create').click()
    const editor = page.locator('.deck-editor')
    await expect(editor).toBeVisible()
    const deckName = `Speak Empty ${Date.now()}`
    await editor.locator('input[placeholder="e.g. B1 Vocabulary"]').fill(deckName)
    await editor.locator('.btn-save').click()

    await gotoFlashcards(page)
    const emptyCard = page.locator('.deck-card', { hasText: deckName })
    await expect(emptyCard.locator('.btn-speak')).toBeDisabled()
  })
})

test.describe('Flashcard Frenzy', () => {
  test('settings direction toggle flips active side', async ({ page }) => {
    await gotoFlashcards(page)
    await page.locator('.btn-frenzy-all').click()
    await expect(page).toHaveURL(/\/flashcards\/frenzy/)

    // Deck-select view with the DE/EN direction toggle.
    const deToEn = page.locator('.dir-btn').first()
    const enToDe = page.locator('.dir-btn').nth(1)
    await expect(deToEn).toBeVisible()

    // Default is front-to-back (DE -> EN).
    await expect(deToEn).toHaveClass(/active/)
    await expect(enToDe).not.toHaveClass(/active/)

    // Flip to EN -> DE.
    await enToDe.click()
    await expect(enToDe).toHaveClass(/active/)
    await expect(deToEn).not.toHaveClass(/active/)

    // Flip back to DE -> EN.
    await deToEn.click()
    await expect(deToEn).toHaveClass(/active/)
  })

  test('play a frenzy session, answer, see feedback, end early, return', async ({ page }) => {
    await gotoFlashcards(page)
    await page.locator('.btn-frenzy-all').click()
    await expect(page).toHaveURL(/\/flashcards\/frenzy/)

    // Open settings and set a short 3s timer + force multiple-choice recognition,
    // so a card can time out quickly and the choice UI is deterministic.
    await page.locator('.btn-settings').click()
    await expect(page.locator('.settings-panel')).toBeVisible()
    const timer = page.locator('.setting-row input[type="range"]')
    await timer.fill('3')
    await expect(page.locator('.setting-value')).toHaveText('3s')
    await page.locator('.setting-row select').first().selectOption('recognition')

    // Start the session (default selection includes all due decks).
    const startBtn = page.locator('.btn-start')
    await expect(startBtn).toBeEnabled()
    await startBtn.click()

    // Playing view: progress + recognition choices.
    await expect(page.locator('.frenzy-progress')).toBeVisible()
    const choices = page.locator('.choice-btn')
    await expect(choices.first()).toBeVisible()
    await expect(page.locator('.frenzy-progress .progress-text')).toHaveText(/^0 \//)

    // Answer the first card (any choice) -> feedback overlay appears.
    await choices.first().click()
    await expect(page.locator('.feedback-overlay')).toBeVisible()

    // After the 1200ms feedback pause, the next card is shown and progress advances.
    await expect(page.locator('.feedback-overlay')).toHaveCount(0, { timeout: 4000 })
    await expect(page.locator('.frenzy-card')).toBeVisible()
    await expect(page.locator('.frenzy-progress .progress-text')).toHaveText(/^1 \//)

    // Let one card time out via the 3s timer -> feedback overlay, then next card.
    await expect(page.locator('.feedback-overlay')).toBeVisible({ timeout: 6000 })
    await expect(page.locator('.feedback-overlay')).toHaveCount(0, { timeout: 4000 })
    await expect(page.locator('.frenzy-progress .progress-text')).toHaveText(/^2 \//)

    // End the session early -> results screen with stats.
    await page.locator('.btn-end').click()
    const results = page.locator('.frenzy-results')
    await expect(results).toBeVisible()
    await expect(results).toContainText('Session Complete!')
    await expect(results).toContainText('Total Score')
    await expect(results).toContainText('Accuracy')
    await expect(results).toContainText('Best Streak')

    // Done returns to the flashcards deck list.
    await page.locator('.btn-done').click()
    await expect(page).toHaveURL(/\/flashcards$/)
    await expect(page.locator('.deck-list')).toBeVisible()
  })
})
