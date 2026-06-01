import { apiGet } from './api'

export interface DictMeaning {
  german: string
  english: string
  audioId: number | null
}

export interface DictResult {
  word: string
  sourceUrl: string
  meanings: DictMeaning[]
}

/** Fetch the top dict.cc translations for a word via the local proxy server. */
export async function fetchDictionary(word: string): Promise<DictResult> {
  return apiGet<DictResult>(`/api/dict?s=${encodeURIComponent(word)}`)
}
