import { DICT_TIMEOUT_MS, DICT_CACHE_TTL_MS } from '../config'

const JSON_HEADERS = { 'Content-Type': 'application/json' }
const MAX_MEANINGS = 5
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

export interface DictMeaning {
  german: string
  english: string
  audioId: number | null
}

interface DictResult {
  word: string
  sourceUrl: string
  meanings: DictMeaning[]
}

// Simple in-memory cache so repeated lookups of the same word never re-hit dict.cc.
const cache = new Map<string, { data: DictResult; expires: number }>()

function decodeEntry(raw: string): string {
  return raw
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim()
}

/** Pull a `var <name> = new Array("a","b",...)` literal of quoted strings out of the page. */
function extractStringArray(html: string, name: string): string[] {
  const m = html.match(new RegExp(`var ${name} = new Array\\(([\\s\\S]*?)\\)`))
  if (!m) return []
  const out: string[] = []
  const re = /"((?:[^"\\]|\\.)*)"/g
  let mm: RegExpExecArray | null
  while ((mm = re.exec(m[1])) !== null) out.push(decodeEntry(mm[1]))
  return out
}

/** Pull a `var <name> = new Array(0,123,...)` literal of numbers out of the page. */
function extractNumberArray(html: string, name: string): number[] {
  const m = html.match(new RegExp(`var ${name} = new Array\\(([\\s\\S]*?)\\)`))
  if (!m) return []
  return m[1].split(',').map((s) => {
    const n = parseInt(s.trim(), 10)
    return Number.isNaN(n) ? 0 : n
  })
}

function parseDictHtml(html: string): DictMeaning[] {
  // dict.cc consistently puts the English gloss in c1Arr and the German term in
  // c2Arr for German-input queries (true even for cognates like "Bank"/"Baby",
  // where the English word equals the query). So orient by column, not by
  // matching the query — matching flips wrongly on loanwords.
  const englishArr = extractStringArray(html, 'c1Arr')
  const germanArr = extractStringArray(html, 'c2Arr')
  const ids = extractNumberArray(html, 'idArr')
  if (!englishArr.length || !germanArr.length) return []

  const meanings: DictMeaning[] = []
  const seen = new Set<string>()
  // Index 0 is always an empty header slot in dict.cc's arrays.
  for (let i = 1; i < germanArr.length && meanings.length < MAX_MEANINGS; i++) {
    const german = germanArr[i]?.trim() ?? ''
    const english = englishArr[i]?.trim() ?? ''
    if (!german || !english) continue
    // Dedupe on the whole pair so variety on either side is preserved
    // (e.g. lecker→delicious/yummy, or Baby→klein/unreif).
    const key = `${german.toLowerCase()}|||${english.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    meanings.push({ german, english, audioId: ids[i] || null })
  }
  return meanings
}

export async function handleDict(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const word = (url.searchParams.get('s') ?? '').trim()

  if (!word) return jsonError('Query parameter "s" is required', 400)
  if (word.length > 100) return jsonError('Query too long', 400)

  const sourceUrl = `https://www.dict.cc/?s=${encodeURIComponent(word)}`
  const cacheKey = word.toLowerCase()

  const cached = cache.get(cacheKey)
  if (cached && cached.expires > Date.now()) {
    return new Response(JSON.stringify(cached.data), { headers: JSON_HEADERS })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), DICT_TIMEOUT_MS)

  try {
    const response = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'de,en' },
    })
    clearTimeout(timeout)

    if (!response.ok) {
      return jsonError(`dict.cc returned ${response.status}`, 502)
    }

    const html = await response.text()
    const meanings = parseDictHtml(html)
    const data: DictResult = { word, sourceUrl, meanings }

    cache.set(cacheKey, { data, expires: Date.now() + DICT_CACHE_TTL_MS })
    // Keep the cache from growing without bound.
    if (cache.size > 2000) cache.delete(cache.keys().next().value as string)

    return new Response(JSON.stringify(data), { headers: JSON_HEADERS })
  } catch (err: unknown) {
    clearTimeout(timeout)
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonError('dict.cc request timed out', 504)
    }
    return jsonError('dict.cc unreachable', 502)
  }
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), { status, headers: JSON_HEADERS })
}
