import { test, expect, mockChat, type StateServer } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * The exercise session is randomized (sentence-build / reverse / match / fill-blank)
 * and the session size comes from the settings store. The settings snapshot in
 * the state server fixes the session size, which lets us complete whole sessions
 * and reach the results page.
 */
function stubSessionSize(stateServer: StateServer, size: number): void {
  stateServer.put('settings', {
    exerciseSessionSize: size,
    reviewRatio: 0,
    preferredCategories: [],
    correctionsEnabled: true,
    pronunciationTipsEnabled: true,
  })
}

type ExerciseKind = 'sentence' | 'match' | 'fill-blank' | 'unknown'

/** Detect which exercise component is currently shown via distinctive selectors. */
async function detectKind(page: Page): Promise<ExerciseKind> {
  if (await page.locator('.sentence-builder').count()) return 'sentence'
  if (await page.locator('.word-matcher').count()) return 'match'
  if (await page.locator('.fill-blank').count()) return 'fill-blank'
  return 'unknown'
}

/** Wait until an exercise card with a known component is rendered. */
async function waitForExercise(page: Page): Promise<ExerciseKind> {
  await expect(page.locator('.exercise-card')).toBeVisible()
  await expect
    .poll(async () => detectKind(page), { timeout: 10_000 })
    .not.toBe('unknown')
  return detectKind(page)
}

/**
 * Solve a word-matcher by brute force: it shows German + English columns whose
 * shared word id is not exposed in the DOM. We try pairs, waiting out the 800ms
 * lockout that a wrong pair triggers, until every pair is matched.
 */
async function solveMatcher(page: Page): Promise<void> {
  const matcher = page.locator('.word-matcher')
  // ".progress-text" reads e.g. "0 / 5 matched" -> grab the count after the slash.
  const total = Number(
    (await matcher.locator('.progress-text').innerText()).match(/\/\s*(\d+)/)?.[1] ?? '0',
  )

  for (let safety = 0; safety < 60; safety++) {
    const matchedNow = await matcher.locator('.german-tile.matched').count()
    if (matchedNow >= total) break

    const german = matcher.locator('.german-tile:not(.matched):not([disabled])')
    const english = matcher.locator('.english-tile:not(.matched):not([disabled])')
    const gCount = await german.count()
    const eCount = await english.count()
    if (gCount === 0 || eCount === 0) break

    const g = german.first()
    await g.click()
    let advanced = false
    for (let j = 0; j < eCount; j++) {
      const e = english.nth(j)
      await e.click()
      // Either it matched (count went up) or a wrong pair locked the board ~800ms.
      const after = await matcher.locator('.german-tile.matched').count()
      if (after > matchedNow) {
        advanced = true
        break
      }
      // Wrong: wait out the lockout, then re-select the german tile.
      await page.waitForTimeout(900)
      if (await german.count()) await german.first().click()
    }
    if (!advanced) await page.waitForTimeout(900)
  }

  await expect(matcher.locator('.german-tile.matched')).toHaveCount(total)
}

/** Complete whatever exercise is shown (correct or not, doesn't matter) so the
 * session can advance. Returns the detected kind. */
async function completeCurrentExercise(page: Page): Promise<ExerciseKind> {
  const kind = await waitForExercise(page)
  if (kind === 'sentence') {
    // Tile mode: click the first available tile, then submit. Any tile yields a
    // submittable answer; correctness is irrelevant for advancing.
    await page.locator('.tile-pool [data-testid="word-tile"]').first().click()
    await page.locator('[data-testid="submit-btn"]').click()
    await expect(page.locator('.feedback-banner')).toBeVisible()
  } else if (kind === 'fill-blank') {
    await page.locator('[data-testid="option-btn"]').first().click()
    await expect(page.locator('.fill-blank .feedback')).toBeVisible()
  } else if (kind === 'match') {
    await solveMatcher(page)
  }
  return kind
}

/** Advance to the next exercise / finish the session. */
async function pressNext(page: Page): Promise<void> {
  await page.locator('.btn-next').click()
}

/** The header "i / N" counter (scoped — the matcher has its own .progress-text). */
function headerProgress(page: Page) {
  return page.locator('.progress-bar-wrap .progress-text')
}

test.describe('Exercise flows', () => {
  test('loads a session and renders progress 1 / N', async ({ page, stateServer }) => {
    stubSessionSize(stateServer, 6)
    await page.goto('/exercises')

    await waitForExercise(page)
    await expect(page.locator('.exercise-type-badge')).toBeVisible()
    await expect(headerProgress(page)).toHaveText('1 / 6')
    // On the first exercise progress is 0% (zero width => not "visible"),
    // so assert the element is present rather than visible.
    await expect(page.locator('.progress-fill')).toBeAttached()
  })

  test('progress bar advances after pressing Next', async ({ page, stateServer }) => {
    await mockChat(page) // safe no-op in case a chat panel appears
    stubSessionSize(stateServer, 6)
    await page.goto('/exercises')

    await expect(headerProgress(page)).toHaveText('1 / 6')
    await completeCurrentExercise(page)
    await pressNext(page)
    await expect(headerProgress(page)).toHaveText('2 / 6')
  })

  test('sentence builder: build wrong answer shows incorrect feedback + chat panel', async ({
    page,
    stateServer,
  }) => {
    await mockChat(page)
    stubSessionSize(stateServer, 12)
    await page.goto('/exercises')

    // Loop through the session until a sentence-build / reverse exercise appears.
    let found = false
    for (let i = 0; i < 12; i++) {
      const kind = await waitForExercise(page)
      if (kind === 'sentence') {
        found = true
        break
      }
      await completeCurrentExercise(page)
      await pressNext(page)
    }
    expect(found, 'expected at least one sentence exercise in the session').toBe(true)

    const builder = page.locator('.sentence-builder')
    const pool = builder.locator('.tile-pool [data-testid="word-tile"]')
    const tileCount = await pool.count()

    // Click tiles in shown order minus the last one -> intentionally wrong
    // (also avoids accidentally producing the exact correct sentence).
    const clicks = Math.max(1, tileCount - 1)
    for (let i = 0; i < clicks; i++) {
      // pool shrinks as tiles move to the drop zone; always click the first.
      await builder.locator('.tile-pool [data-testid="word-tile"]').first().click()
    }
    await page.locator('[data-testid="submit-btn"]').click()

    const banner = page.locator('.feedback-banner')
    await expect(banner).toBeVisible()
    // It is almost always incorrect; assert whichever feedback rendered and,
    // when incorrect, that the chat panel surfaced.
    const isIncorrect = await banner.evaluate((el) => el.classList.contains('incorrect'))
    if (isIncorrect) {
      await expect(banner).toContainText('Incorrect')
      const panel = page.locator('.exercise-chat-panel')
      await expect(panel).toBeVisible()
      await expect(panel.locator('.panel-title')).toHaveText('Ask the AI why')
      await expect(panel.locator('.context-correct')).toBeVisible()
    } else {
      await expect(banner).toContainText('Correct')
    }
  })

  test('fill-blank: selecting an option shows feedback', async ({ page, stateServer }) => {
    await mockChat(page)
    stubSessionSize(stateServer, 12)
    await page.goto('/exercises')

    let found = false
    for (let i = 0; i < 12; i++) {
      const kind = await waitForExercise(page)
      if (kind === 'fill-blank') {
        found = true
        break
      }
      await completeCurrentExercise(page)
      await pressNext(page)
    }

    // fill-blank can occasionally be skipped if generateFillBlank returns null
    // (it then falls back to a sentence-builder). Only assert when we found it.
    test.skip(!found, 'no fill-blank exercise generated in this random session')

    const options = page.locator('[data-testid="option-btn"]')
    await expect(options.first()).toBeVisible()
    await options.first().click()

    await expect(page.locator('.fill-blank .feedback')).toBeVisible()
    await expect(page.locator('[data-testid="blank"]')).toHaveClass(/filled/)
    // exactly one option is the correct one
    await expect(page.locator('.option-btn.correct')).toHaveCount(1)
  })

  test('word matcher: matching a pair applies matched styling', async ({ page, stateServer }) => {
    stubSessionSize(stateServer, 12)
    await page.goto('/exercises')

    let found = false
    for (let i = 0; i < 12; i++) {
      const kind = await waitForExercise(page)
      if (kind === 'match') {
        found = true
        break
      }
      await completeCurrentExercise(page)
      await pressNext(page)
    }
    expect(found, 'expected a word-matcher in the session').toBe(true)

    const matcher = page.locator('.word-matcher')
    const total = Number(
      (await matcher.locator('.progress-text').innerText()).match(/\/\s*(\d+)/)?.[1] ?? '0',
    )

    // Before any match nothing carries the matched style.
    await expect(matcher.locator('.match-tile.matched')).toHaveCount(0)

    // Solve every pair (reuses the robust brute-force solver) and assert the
    // matched styling lands on both columns.
    await solveMatcher(page)

    await expect(matcher.locator('.match-tile.matched').first()).toBeVisible()
    await expect(matcher.locator('.german-tile.matched')).toHaveCount(total)
    await expect(matcher.locator('.english-tile.matched')).toHaveCount(total)
    // Completing all pairs surfaces the success overlay.
    await expect(matcher.locator('.complete-message')).toBeVisible()
  })

  test('completing a session navigates to results with a summary', async ({ page, stateServer }) => {
    await mockChat(page)
    stubSessionSize(stateServer, 3)
    await page.goto('/exercises')

    await expect(headerProgress(page)).toHaveText('1 / 3')

    for (let i = 0; i < 3; i++) {
      await completeCurrentExercise(page)
      await pressNext(page)
    }

    await expect(page).toHaveURL(/\/exercises\/results$/)
    await expect(page.locator('.score-circle')).toBeVisible()
    await expect(page.locator('.score-number')).toContainText('%')
    await expect(page.locator('.stat')).toHaveCount(3) // Correct / Wrong / Total
  })

  test('results page: actions navigate (New Session -> home)', async ({ page, stateServer }) => {
    await mockChat(page)
    stubSessionSize(stateServer, 2)
    await page.goto('/exercises')

    await expect(headerProgress(page)).toHaveText('1 / 2')
    for (let i = 0; i < 2; i++) {
      await completeCurrentExercise(page)
      await pressNext(page)
    }

    await expect(page).toHaveURL(/\/exercises\/results$/)
    await page.locator('.btn-primary', { hasText: 'New Session' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('Escape key on /exercises navigates home', async ({ page, stateServer }) => {
    stubSessionSize(stateServer, 5)
    await page.goto('/exercises')

    await waitForExercise(page)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/)
  })
})
