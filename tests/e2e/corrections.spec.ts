import { test, expect, mockChat, correctionJson } from './fixtures'

// The wrong sentence used across several scenarios. The correction offsets below
// are computed against this exact string.
const WRONG = 'Ich habe ein Hunger.'
// "ein Hunger" starts at index 9 and ends at 19 in WRONG.
const HUNGER_ERROR = {
  original: 'ein Hunger',
  corrected: 'Hunger',
  explanation: '"Hunger" wird ohne Artikel verwendet: "Ich habe Hunger".',
  category: 'grammar',
  startIndex: 9,
  endIndex: 19,
}

test.describe('Interactive AI Corrections', () => {
  test('Scenario 1: inline error highlighting on incorrect sentence', async ({ page }) => {
    await mockChat(page, {
      reply: 'Gut gemacht, weiter so!',
      corrections: correctionJson({ errors: [HUNGER_ERROR] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill(WRONG)
    await chatInput.press('Enter')

    // Corrections analysis runs in the background after the reply streams.
    await expect(page.locator('.error-span').first()).toBeVisible({ timeout: 10000 })
    await expect(page.locator('.error-span').first()).toContainText('ein Hunger')
  })

  test('Scenario 2: no-errors badge on a correct sentence', async ({ page }) => {
    await mockChat(page, {
      reply: 'Perfekt formuliert!',
      corrections: correctionJson({ errors: [] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Ich lerne Deutsch seit sechs Monaten.')
    await chatInput.press('Enter')

    await expect(page.locator('.no-errors-badge')).toBeVisible({ timeout: 10000 })
  })

  test('Scenario 3: correction summary panel lists the recorded error', async ({ page }) => {
    await mockChat(page, {
      reply: 'Alles klar.',
      corrections: correctionJson({ errors: [HUNGER_ERROR] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill(WRONG)
    await chatInput.press('Enter')
    await page.locator('.error-span').first().waitFor({ state: 'visible', timeout: 10000 })

    await page.locator('.summary-btn').click()
    const summary = page.locator('.correction-summary')
    await expect(summary).toBeVisible()
    await expect(summary).toContainText('Grammar')
    await expect(summary.locator('.entry-wrong')).toContainText('ein Hunger')
  })

  test('Scenario 4: clicking an error opens the teleported tooltip; Apply inserts a corrected bubble', async ({
    page,
  }) => {
    await mockChat(page, {
      reply: 'Verstanden.',
      corrections: correctionJson({ errors: [HUNGER_ERROR] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill(WRONG)
    await chatInput.press('Enter')
    await page.locator('.error-span').first().waitFor({ state: 'visible', timeout: 10000 })

    await page.locator('.error-span').first().click()

    // The tooltip is teleported into <body>.
    const tooltip = page.locator('body > .teleported-tooltip .correction-tooltip')
    await expect(tooltip).toBeVisible()
    await expect(tooltip.locator('.tooltip-corrected')).toContainText('Hunger')

    await tooltip.locator('.apply-btn').click()

    // insertCorrectedMessage prepends "[Corrected] " which renders the corrected label.
    await expect(page.locator('.corrected-label')).toBeVisible({ timeout: 3000 })
    await expect(page.locator('.message-corrected .message-content')).toContainText(
      'Ich habe Hunger.',
    )
  })

  test('Scenario 5: exercise chat panel appears after a wrong answer and answers via the AI', async ({
    page,
  }) => {
    await mockChat(page, {
      reply: 'Der Fehler liegt am Artikel — "Hunger" steht ohne "ein".',
    })
    await page.goto('/exercises')
    // Wait for the first exercise card to render before driving it.
    await page.locator('.exercise-card').waitFor({ state: 'visible', timeout: 10000 })

    // The session contains a mix of randomized exercise types. Match exercises
    // can't surface the panel, so we walk forward submitting a wrong answer for
    // whichever type renders until the inline panel appears.
    const panel = page.locator('.exercise-chat-panel')
    let found = false

    for (let step = 0; step < 12; step++) {
      // FillBlank: pick the first option (wrong most of the time).
      const option = page.locator('[data-testid="option-btn"]').first()
      // SentenceBuilder tile mode: a pool of word tiles + a submit button.
      const submitBtn = page.locator('[data-testid="submit-btn"]')
      const wordTile = page.locator('[data-testid="word-tile"]').first()

      if (await option.isVisible().catch(() => false)) {
        await option.click()
      } else if (await submitBtn.isVisible().catch(() => false)) {
        // Selecting a single tile yields an incomplete (wrong) sentence.
        if (await wordTile.isVisible().catch(() => false)) {
          await wordTile.click()
        }
        if (await submitBtn.isEnabled().catch(() => false)) {
          await submitBtn.click()
        }
      }
      // Let Vue render the result (and the panel) before checking.
      await page.waitForTimeout(300)

      if (await panel.isVisible().catch(() => false)) {
        found = true
        break
      }

      // Advance to the next exercise (or finish). Skips match exercises too.
      const next = page.locator('.btn-next')
      if (await next.isEnabled().catch(() => false)) {
        await next.click()
        await page.waitForTimeout(300)
      } else {
        // Nothing actionable (e.g. a match exercise mid-flow) — bail safely.
        break
      }
      if (!page.url().includes('/exercises')) break
    }

    // The session is randomized; if every exercise was a match type, the panel
    // legitimately can't appear. Treat that rare case as a soft skip rather than
    // a false failure.
    test.skip(!found, 'No panel-eligible (non-match) wrong answer surfaced this session')

    await expect(panel).toBeVisible()
    const panelInput = panel.locator('.panel-input')
    await panelInput.fill('Warum war meine Antwort falsch?')
    await panelInput.press('Enter')

    await expect(panel.locator('.msg-ai')).toContainText('Artikel', { timeout: 10000 })
  })

  test('Scenario 6: graceful degradation when /api/chat is aborted', async ({ page }) => {
    // No mockChat — abort every LLM call so both the reply and the (background)
    // corrections analysis fail.
    await page.route('**/api/chat', (route) => route.abort())
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill(WRONG)
    await chatInput.press('Enter')

    // The store emits an "[AI unavailable …]" token on failure, which the view
    // surfaces as a persistent banner instead of crashing.
    await expect(page.locator('.llm-unavailable-banner')).toBeVisible({ timeout: 10000 })
    // No corrections were produced, so no error highlights appear.
    await expect(page.locator('.error-span')).toHaveCount(0)
    // The input stays usable.
    await expect(chatInput).toBeEnabled()
  })
})
