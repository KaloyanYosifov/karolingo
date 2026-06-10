import { test, expect } from './fixtures'
import type { ExtractTextResult, ExtractUrlResult } from '../../src/services/extractor'

/**
 * /import — text & URL extraction.
 *
 * The fixture's stubWrites() already intercepts POST /api/** with {ok:true}.
 * Playwright matches the MOST RECENTLY registered route first, so the
 * page.route() calls below — registered inside the test, after stubWrites ran
 * in the fixture — win and return our mocked extraction shapes. (Verified
 * empirically: the rendered results below would be empty if the fixture stub
 * won, since {ok:true} has no words/sentences/phrases arrays.)
 */

const mockExtractText: ExtractTextResult = {
  words: [
    {
      german: 'das Haus',
      english: 'the house',
      partOfSpeech: 'noun',
      gender: 'das',
      exampleSentence: 'Das Haus ist groß.',
      exampleTranslation: 'The house is big.',
      category: 'daily-life',
    },
  ],
  sentences: [
    { english: 'I am learning German.', german: 'Ich lerne Deutsch.', grammarFocus: 'present tense' },
    { english: 'The weather is nice today.', german: 'Das Wetter ist heute schön.' },
  ],
  phrases: [
    {
      german: 'Alles klar',
      literalTranslation: 'Everything clear',
      meaning: 'Got it',
      usageContext: 'casual confirmation',
      category: 'reactions',
    },
  ],
}

async function routeExtractText(page: import('@playwright/test').Page) {
  await page.route('**/api/extract-text', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockExtractText),
    })
  })
}

test.describe('import view — text tab', () => {
  test('extracts text and renders result sections', async ({ page }) => {
    await routeExtractText(page)
    await page.goto('/import')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('heading', { name: /Import Content/i })).toBeVisible()

    await page.locator('.text-input').fill('Ich lerne Deutsch. Das Wetter ist heute schön.')
    await page.locator('.btn-extract').click()

    // Sections render with their counts.
    await expect(page.getByRole('heading', { name: /Sentences \(2\)/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Phrases \(1\)/ })).toBeVisible()
    await expect(page.locator('.result-german').filter({ hasText: 'Ich lerne Deutsch.' })).toBeVisible()
    await expect(page.locator('.result-german').filter({ hasText: 'Alles klar' })).toBeVisible()
  })

  test('adding a sentence and a phrase changes button state', async ({ page }) => {
    await routeExtractText(page)
    await page.goto('/import')
    await page.waitForLoadState('networkidle')

    await page.locator('.text-input').fill('Ich lerne Deutsch.')
    await page.locator('.btn-extract').click()
    await expect(page.getByRole('heading', { name: /Sentences \(2\)/ })).toBeVisible()

    const sentenceSection = page.locator('.result-section').filter({ hasText: 'Sentences' })
    const firstAddBtn = sentenceSection.locator('.result-item .btn-add').first()
    await expect(firstAddBtn).toHaveText('+')
    await firstAddBtn.click()
    await expect(firstAddBtn).toHaveClass(/added/)
    await expect(firstAddBtn).toHaveText('✓')

    const phraseSection = page.locator('.result-section').filter({ hasText: 'Phrases' })
    const phraseAddBtn = phraseSection.locator('.result-item .btn-add').first()
    await phraseAddBtn.click()
    await expect(phraseAddBtn).toHaveClass(/added/)
  })

  test('add-all marks every item in the section', async ({ page }) => {
    await routeExtractText(page)
    await page.goto('/import')
    await page.waitForLoadState('networkidle')

    await page.locator('.text-input').fill('Ich lerne Deutsch.')
    await page.locator('.btn-extract').click()
    await expect(page.getByRole('heading', { name: /Sentences \(2\)/ })).toBeVisible()

    const sentenceSection = page.locator('.result-section').filter({ hasText: 'Sentences' })
    await sentenceSection.getByRole('button', { name: 'Add All' }).click()

    const addBtns = sentenceSection.locator('.result-item .btn-add')
    const count = await addBtns.count()
    expect(count).toBe(2)
    for (let i = 0; i < count; i++) {
      await expect(addBtns.nth(i)).toHaveClass(/added/)
    }
  })
})

test.describe('import view — url tab', () => {
  test('URL extraction chains into text extraction', async ({ page }) => {
    const mockUrl: ExtractUrlResult = {
      title: 'A German Article',
      content: 'Ich lerne Deutsch. Das Wetter ist heute schön.',
      excerpt: 'Learning German.',
    }
    await page.route('**/api/extract', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockUrl),
      })
    })
    await routeExtractText(page)

    await page.goto('/import')
    await page.waitForLoadState('networkidle')

    // Switch to URL tab.
    await page.locator('.tab', { hasText: 'URL' }).click()
    await expect(page.locator('.url-input')).toBeVisible()

    await page.locator('.url-input').fill('https://example.com/german-article')
    await page.locator('.btn-extract').click()

    // Chained extract-text result renders.
    await expect(page.getByRole('heading', { name: /Sentences \(2\)/ })).toBeVisible()
    await expect(page.locator('.result-german').filter({ hasText: 'Ich lerne Deutsch.' })).toBeVisible()
  })
})

test.describe('import view — error branch', () => {
  test('shows an error message when extraction fails', async ({ page }) => {
    await page.route('**/api/extract-text', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'boom' }),
      })
    })

    await page.goto('/import')
    await page.waitForLoadState('networkidle')

    await page.locator('.text-input').fill('Ich lerne Deutsch.')
    await page.locator('.btn-extract').click()

    await expect(page.locator('.error-banner')).toBeVisible()
    // No results section rendered on failure.
    await expect(page.locator('.result-section')).toHaveCount(0)
  })
})
