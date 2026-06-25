import type { PronounceResponse, PronounceWord, PronunciationResult, ScoredWord } from '@/types'

// --- Tunable constants ---

/** Matched word with probability below this is "shaky" rather than "good". */
export const CLARITY_THRESHOLD = 0.5
/** Weight of intelligibility (right words recognized) in the overall score. */
export const W_INTELLIGIBILITY = 0.6
/** Weight of clarity (how confidently words were recognized) in the overall score. */
export const W_CLARITY = 0.4

type Scored = Omit<PronunciationResult, 'itemId' | 'attemptedAt'>

interface Token {
  display: string
  norm: string
  probability?: number
}

/** Lowercase, expand umlauts/ß to digraphs, and drop everything that isn't a letter or digit. */
export function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/[^a-z0-9]/g, '')
}

function splitWords(s: string): string[] {
  return s.trim().split(/\s+/).filter(Boolean)
}

function targetTokens(target: string): Token[] {
  return splitWords(target)
    .map((display) => ({ display, norm: normalizeToken(display) }))
    .filter((t) => t.norm !== '')
}

function spokenTokens(response: Pick<PronounceResponse, 'text' | 'words'>): Token[] {
  const source: { display: string; probability?: number }[] = response.words.length
    ? response.words.map((w: PronounceWord) => ({ display: w.word, probability: w.probability }))
    : splitWords(response.text).map((display) => ({ display }))
  return source
    .map((t) => ({ display: t.display, norm: normalizeToken(t.display), probability: t.probability }))
    .filter((t) => t.norm !== '')
}

type Op = { target: number | null; spoken: number | null }

const MATCH = 1
const MISMATCH = -1
const GAP = -1

/** Needleman–Wunsch global alignment over normalized tokens. */
function align(target: Token[], spoken: Token[]): Op[] {
  const n = target.length
  const m = spoken.length
  const width = m + 1

  // Flat (n+1)×(m+1) score matrix; cell(i, j) = dp[i * width + j].
  const dp = Array.from<number>({ length: (n + 1) * width }).fill(0)
  const cell = (i: number, j: number): number => dp[i * width + j] as number
  const set = (i: number, j: number, v: number) => {
    dp[i * width + j] = v
  }
  const subScore = (i: number, j: number): number =>
    cell(i - 1, j - 1) + (target[i - 1]!.norm === spoken[j - 1]!.norm ? MATCH : MISMATCH)

  for (let i = 0; i <= n; i++) set(i, 0, i * GAP)
  for (let j = 0; j <= m; j++) set(0, j, j * GAP)
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      set(i, j, Math.max(subScore(i, j), cell(i - 1, j) + GAP, cell(i, j - 1) + GAP))
    }
  }

  const ops: Op[] = []
  let i = n
  let j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && cell(i, j) === subScore(i, j)) {
      ops.push({ target: i - 1, spoken: j - 1 })
      i--
      j--
    } else if (i > 0 && cell(i, j) === cell(i - 1, j) + GAP) {
      ops.push({ target: i - 1, spoken: null })
      i--
    } else {
      ops.push({ target: null, spoken: j - 1 })
      j--
    }
  }
  return ops.reverse()
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Compare what was said against the target line. Returns per-word verdicts plus
 * intelligibility (right words recognized) and clarity (how confidently), blended
 * into a 0–100 overall score and a 0–5 SM-2 quality. Pure — caller attaches itemId/time.
 */
export function scoreAttempt(
  target: string,
  response: Pick<PronounceResponse, 'text' | 'words'>,
): Scored {
  const targets = targetTokens(target)
  const spoken = spokenTokens(response)
  const transcript = response.text.trim() || spoken.map((t) => t.display).join(' ')

  if (targets.length === 0) {
    return {
      target,
      transcript,
      perWord: [],
      intelligibility: 0,
      clarity: 0,
      overall: 0,
      quality: 0,
      troubleWords: [],
    }
  }

  const ops = align(targets, spoken)
  const perWord: ScoredWord[] = []

  for (const op of ops) {
    if (op.target === null) continue // extra spoken word (insertion) — surfaced via transcript
    const t = targets[op.target]
    if (!t) continue
    const s = op.spoken === null ? undefined : spoken[op.spoken]
    if (!s) {
      perWord.push({ target: t.display, status: 'missed' })
      continue
    }
    if (t.norm !== s.norm) {
      perWord.push({ target: t.display, status: 'wrong', spoken: s.display, probability: s.probability })
      continue
    }
    // matched word
    if (s.probability !== undefined) {
      perWord.push({
        target: t.display,
        status: s.probability < CLARITY_THRESHOLD ? 'shaky' : 'good',
        probability: s.probability,
      })
    } else {
      perWord.push({ target: t.display, status: 'good' })
    }
  }

  return { target, transcript, perWord, ...summarize(perWord) }
}

// A recognized word counts toward intelligibility; an accepted synonym ('variant')
// counts too — the learner produced valid German, just not the exact target word.
const RECOGNIZED = new Set<ScoredWord['status']>(['good', 'shaky', 'variant'])

/** Derive the aggregate scores from the per-word verdicts. */
function summarize(perWord: ScoredWord[]): Omit<Scored, 'target' | 'transcript' | 'perWord'> {
  const total = perWord.length
  if (total === 0) {
    return { intelligibility: 0, clarity: 0, overall: 0, quality: 0, troubleWords: [] }
  }
  const recognized = perWord.filter((w) => RECOGNIZED.has(w.status))
  const probs = recognized.map((w) => w.probability).filter((p): p is number => p !== undefined)
  const intelligibility = recognized.length / total
  const clarity = probs.length ? probs.reduce((a, b) => a + b, 0) / probs.length : intelligibility
  const overall = Math.round(100 * (W_INTELLIGIBILITY * intelligibility + W_CLARITY * clarity))
  const quality = clamp(Math.round(overall / 20), 0, 5)
  const troubleWords = perWord
    .filter((w) => w.status !== 'good' && w.status !== 'variant')
    .map((w) => w.target)
  return { intelligibility, clarity, overall, quality, troubleWords }
}

/**
 * Re-score after an external judge (the LLM) accepts some substitutions as valid
 * synonyms/variants. The accepted `wrong` words become `variant` and the aggregate
 * scores are recomputed. Pure — `acceptedIndices` index into `result.perWord`.
 */
export function applySynonyms(
  result: PronunciationResult,
  acceptedIndices: Set<number>,
): PronunciationResult {
  const perWord = result.perWord.map((w, i) =>
    acceptedIndices.has(i) && w.status === 'wrong' ? { ...w, status: 'variant' as const } : w,
  )
  return { ...result, perWord, ...summarize(perWord) }
}
