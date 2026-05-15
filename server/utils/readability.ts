import { Readability } from '@mozilla/readability'
import { parseHTML } from 'linkedom'

export interface ReadabilityResult {
  title: string
  textContent: string
  excerpt: string
}

export function extractReadableContent(html: string): ReadabilityResult | null {
  const { document } = parseHTML(html)
  const reader = new Readability(document as unknown as Document)
  const article = reader.parse()

  if (!article) return null

  return {
    title: article.title ?? '',
    textContent: article.textContent?.trim() ?? '',
    excerpt: (article.textContent?.trim() ?? '').slice(0, 200),
  }
}
