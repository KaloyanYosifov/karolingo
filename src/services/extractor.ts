import { apiPost } from '@/services/api'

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
  return apiPost('/api/extract', { url })
}

export async function extractFromText(
  text: string,
  focusAreas: string[] = ['vocabulary', 'sentences', 'phrases'],
): Promise<ExtractTextResult> {
  return apiPost('/api/extract-text', { text, focusAreas })
}
