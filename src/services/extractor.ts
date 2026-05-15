export interface ExtractUrlResult {
  title: string
  content: string
  excerpt: string
}

export interface ExtractedWord {
  german: string
  english: string
  partOfSpeech: string
  gender?: string | null
  exampleSentence: string
  exampleTranslation: string
  category: string
}

export interface ExtractedSentence {
  english: string
  german: string
  grammarFocus?: string
}

export interface ExtractedPhrase {
  german: string
  literalTranslation: string
  meaning: string
  usageContext: string
  category: string
}

export interface ExtractTextResult {
  words: ExtractedWord[]
  sentences: ExtractedSentence[]
  phrases: ExtractedPhrase[]
}

export async function extractFromUrl(url: string): Promise<ExtractUrlResult> {
  const res = await fetch('/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(err.error ?? `Extract failed with status ${res.status}`)
  }
  return res.json()
}

export async function extractFromText(
  text: string,
  focusAreas: string[] = ['vocabulary', 'sentences', 'phrases'],
): Promise<ExtractTextResult> {
  const res = await fetch('/api/extract-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, focusAreas }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }))
    throw new Error(err.error ?? `Extract-text failed with status ${res.status}`)
  }
  return res.json()
}
