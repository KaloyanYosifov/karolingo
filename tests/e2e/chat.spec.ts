import { test, expect, mockChat, correctionJson } from './fixtures'

const WRONG = 'Ich habe ein Hunger.'
const HUNGER_ERROR = {
  original: 'ein Hunger',
  corrected: 'Hunger',
  explanation: '"Hunger" wird ohne Artikel verwendet.',
  category: 'grammar',
  startIndex: 9,
  endIndex: 19,
}

test.describe('Chat flows', () => {
  test('sending a message shows the user bubble and the streamed assistant reply', async ({
    page,
  }) => {
    await mockChat(page, {
      reply: 'Hallo! Schön, dass du übst.',
      corrections: correctionJson({ errors: [] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Hallo, wie geht es dir?')
    await chatInput.press('Enter')

    // User bubble.
    await expect(page.locator('.message-user .message-content')).toContainText(
      'Hallo, wie geht es dir?',
    )
    // Streamed (mocked) assistant reply lands as an assistant bubble.
    await expect(page.locator('.message-assistant')).toContainText('Schön, dass du übst', {
      timeout: 10000,
    })
  })

  test('agent selector: switching to another default agent updates the header', async ({ page }) => {
    await mockChat(page)
    await page.goto('/chat/herr-streng')

    await expect(page.locator('.chat-header .agent-name')).toHaveText('Herr Streng')

    // Navigating to /chat/:agentId hides the selector — open it first.
    await page.locator('.toggle-selector-btn').click()
    await expect(page.locator('.agent-selector')).toBeVisible()

    // Switch to Freundin Lisa.
    await page.getByText('Freundin Lisa', { exact: true }).click()

    await expect(page).toHaveURL(/\/chat\/freundin-lisa/)
    await expect(page.locator('.chat-header .agent-name')).toHaveText('Freundin Lisa')
  })

  test('agent selector: create a custom agent and chat with it', async ({ page }) => {
    await mockChat(page, { reply: 'Servus! Ich bin dein neuer Coach.' })
    await page.goto('/chat/herr-streng')

    // The selector is hidden after landing on a specific agent — open it.
    await page.locator('.toggle-selector-btn').click()

    // Open the editor.
    await page.locator('.create-agent-btn').click()
    await expect(page.locator('.agent-editor')).toBeVisible()

    await page.locator('.agent-editor input.input').fill('Coach Max')
    await page
      .locator('.agent-editor textarea.textarea')
      .fill('Du bist ein lockerer Sportcoach, der auf Deutsch motiviert.')
    await page.locator('.agent-editor .btn-save').click()

    // After saving we switch to the new agent.
    await expect(page.locator('.chat-header .agent-name')).toHaveText('Coach Max')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Hallo Coach!')
    await chatInput.press('Enter')

    await expect(page.locator('.message-assistant')).toContainText('neuer Coach', {
      timeout: 10000,
    })
  })

  test('clear-context wipes the conversation after confirming the dialog', async ({ page }) => {
    await mockChat(page, {
      reply: 'Antwort eins.',
      corrections: correctionJson({ errors: [] }),
    })
    await page.goto('/chat/herr-streng')

    const chatInput = page.locator('.chat-input')
    await chatInput.fill('Erste Nachricht.')
    await chatInput.press('Enter')
    await expect(page.locator('.message-user')).toHaveCount(1)
    await expect(page.locator('.message-assistant')).toContainText('Antwort eins', {
      timeout: 10000,
    })

    // clearContext() calls window.confirm — accept it.
    page.on('dialog', (dialog) => dialog.accept())
    await page.locator('.clear-btn').click()

    await expect(page.locator('.message-user')).toHaveCount(0)
    await expect(page.locator('.empty-chat')).toBeVisible()
  })

  test('ask-why on a correction error prefills a quoted question and the AI replies', async ({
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

    // Open the tooltip and ask "Why?".
    await page.locator('.error-span').first().click()
    const tooltip = page.locator('body > .teleported-tooltip .correction-tooltip')
    await expect(tooltip).toBeVisible()
    await tooltip.locator('.ask-why-btn').click()

    // onAskWhy prefills the input with a quoted question referencing the error.
    await expect(chatInput).toHaveValue(/ein Hunger/)

    // Swap the reply for the follow-up explanation, then send the prefilled question.
    await mockChat(page, {
      reply: 'Im Deutschen sagt man "Hunger" ohne Artikel — also "Ich habe Hunger".',
      corrections: correctionJson({ errors: [] }),
    })
    await chatInput.press('Enter')

    await expect(page.locator('.message-assistant').last()).toContainText('ohne Artikel', {
      timeout: 10000,
    })
  })

  // Word lookup is driven by a native text selection + contextmenu event inside an
  // assistant bubble. Synthesizing a real Selection range that ChatMessage's
  // onContextMenu accepts (it checks the live window.getSelection() and that the
  // range lives inside the bubble) is unreliable in headless Chromium, so this
  // flow is intentionally skipped rather than written as a flaky test.
  test.skip('word lookup via text selection (skipped: flaky selection mechanics in headless)', async () => {})
})
