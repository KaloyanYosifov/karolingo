import type { Message, CorrectionError, CorrectionPayload } from '@/types'

interface ChatOptions {
  stream?: boolean
  temperature?: number
  maxTokens?: number
  model?: string
}

export async function* chatCompletion(
  messages: Pick<Message, 'role' | 'content'>[],
  options: ChatOptions = {},
): AsyncIterable<string> {
  const { stream = true, temperature = 0.7, maxTokens = 8192, model = 'good-MOE-MTP' } = options

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream, temperature, max_tokens: maxTokens }),
  })

  if (!response.ok) {
    throw new Error(`LLM error: ${response.status}`)
  }

  if (!stream || !response.body) {
    const data = await response.json()
    yield data.choices[0].message.content as string
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue

      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') return

      try {
        const parsed = JSON.parse(data)
        const content = parsed.choices?.[0]?.delta?.content
        if (content) yield content
      } catch {
        // skip malformed chunks
      }
    }
  }
}

async function collectStream(iter: AsyncIterable<string>): Promise<string> {
  const chunks: string[] = []
  for await (const chunk of iter) {
    chunks.push(chunk)
  }
  return chunks.join('')
}

function extractJsonBlock(raw: string): string | null {
  return raw.match(/\{[\s\S]*\}/)?.[0] ?? null
}

export async function chatCompletionText(
  messages: Pick<Message, 'role' | 'content'>[],
  options: Omit<ChatOptions, 'stream'> = {},
): Promise<string> {
  return collectStream(chatCompletion(messages, { ...options, stream: false }))
}

export async function checkAnswerWithLLM(
  promptText: string,
  expectedAnswer: string,
  userAnswer: string,
  reverse = false,
): Promise<{ correct: boolean; explanation: string }> {
  const direction = reverse ? 'English' : 'German'
  const system = `You are a German language exercise checker. Decide if a student's translation is correct.
Be lenient with: minor punctuation differences, valid alternative word orders, articles (der/die/das), capitalisation.
Be strict with: wrong vocabulary, clearly different meaning, or grammatically broken output.
Always respond with valid JSON only: {"correct": true, "explanation": "..."} or {"correct": false, "explanation": "..."}`

  const user = `Translate to ${direction}: "${promptText}"
Expected: "${expectedAnswer}"
Student wrote: "${userAnswer}"
Is the student correct?`

  const raw = await chatCompletionText(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    { temperature: 0.1, maxTokens: 120 },
  )

  try {
    const parsed = JSON.parse(extractJsonBlock(raw) ?? raw)
    return { correct: Boolean(parsed.correct), explanation: String(parsed.explanation ?? '') }
  } catch {
    const correct = /\bcorrect\b/i.test(raw) && !/\bincorrect\b/i.test(raw)
    return { correct, explanation: raw.trim() }
  }
}

const CORRECTION_SYSTEM_PROMPT = `You are a German language correction engine.
Analyse the LEARNER TEXT below and return ONLY valid JSON — no prose, no markdown fences, no explanation outside the JSON.

JSON schema (respond with this exact structure):
{
  "errors": [
    {
      "original": "<exact erroneous substring from LEARNER TEXT>",
      "corrected": "<correct German form>",
      "explanation": "<1-2 sentence grammar or vocabulary rule>",
      "category": "<grammar|vocabulary|word-order|spelling>",
      "startIndex": <integer, inclusive char offset>,
      "endIndex": <integer, exclusive char offset>
    }
  ],
  "hasErrors": <true|false>,
  "overallFeedback": "<one encouraging sentence>"
}

If there are no errors, return exactly: {"errors":[],"hasErrors":false,"overallFeedback":"..."}
Return ONLY the JSON object. Nothing else. No markdown. No prose.`

function parseCorrectionPayload(raw: string): CorrectionPayload | null {
  const block = extractJsonBlock(raw)
  if (!block) return null
  try {
    const parsed = JSON.parse(block)
    if (!Array.isArray(parsed.errors)) return null
    const errors: CorrectionError[] = parsed.errors
      .filter(
        (e: unknown) =>
          e !== null &&
          typeof e === 'object' &&
          typeof (e as Record<string, unknown>).original === 'string' &&
          typeof (e as Record<string, unknown>).corrected === 'string' &&
          typeof (e as Record<string, unknown>).explanation === 'string' &&
          typeof (e as Record<string, unknown>).startIndex === 'number' &&
          typeof (e as Record<string, unknown>).endIndex === 'number' &&
          ((e as Record<string, unknown>).startIndex as number) >= 0 &&
          ((e as Record<string, unknown>).endIndex as number) >
            ((e as Record<string, unknown>).startIndex as number),
      )
      .map((e: Record<string, unknown>) => ({
        original: e.original as string,
        corrected: e.corrected as string,
        explanation: e.explanation as string,
        category: (['grammar', 'vocabulary', 'word-order', 'spelling'].includes(
          e.category as string,
        )
          ? e.category
          : 'grammar') as CorrectionError['category'],
        startIndex: e.startIndex as number,
        endIndex: e.endIndex as number,
      }))
    return {
      errors,
      hasErrors: errors.length > 0,
      overallFeedback: typeof parsed.overallFeedback === 'string' ? parsed.overallFeedback : '',
    }
  } catch {
    return null
  }
}

// Shared output skeleton so every lookup — dictionary or Ask AI — comes back with
// the exact same labelled sections in the same order.
const LOOKUP_OUTPUT_FORMAT = `Respond in ENGLISH using EXACTLY this structure — these labels, in this order, each on its own line. Do not add, rename, reorder, or drop any label. Plain text only: no markdown, no bold, no preamble, nothing before "Meaning:" or after the last example.

Meaning: <one or two sentences explaining the sense in this context>
Grammar: <part of speech; for a noun give the article der/die/das and the plural; for a verb note if it is separable or irregular>
Prepositions: <the preposition(s) it typically takes and their case, e.g. "warten auf + Akkusativ"; write "—" if it normally takes none>
Examples:
1. <short German sentence> — <its English translation>
2. <short German sentence> — <its English translation>`

const DICTIONARY_SYSTEM_PROMPT = `You are a German tutor helping an English-speaking learner (around level B1). You will be given a German word (or short item) and the sentence it appeared in. A separate dictionary already lists the translations next to your answer, so in "Meaning" describe the sense and nuance — do NOT just list translations. Keep each section tight.

${LOOKUP_OUTPUT_FORMAT}`

const ASK_AI_SYSTEM_PROMPT = `You are a friendly German tutor helping an English-speaking learner (around level B1). The learner selected a German word or phrase from the conversation and wants to understand it. You will be given the selection and the sentence it appeared in. Use that context to choose the right sense. If the selection is an idiom or fixed expression, add a brief literal note inside "Meaning" so it is memorable.

${LOOKUP_OUTPUT_FORMAT}`

function lookupMessages(
  system: string,
  term: string,
  context?: string,
): Pick<Message, 'role' | 'content'>[] {
  const ctxLine = context && context.trim() ? `\nContext sentence: "${context.trim()}"` : ''
  return [
    { role: 'system', content: system },
    { role: 'user', content: `Selection: "${term}"${ctxLine}` },
    // Empty think block so Qwen3-style models skip their monologue and stream the answer directly.
    { role: 'assistant', content: '<think>\n</think>\n' },
  ]
}

/** Stream a short, flashcard-sized German→English dictionary entry for a single word. */
export function lookupWord(word: string, context?: string): AsyncIterable<string> {
  return chatCompletion(lookupMessages(DICTIONARY_SYSTEM_PROMPT, word, context), {
    temperature: 0.2,
    maxTokens: 300,
  })
}

/** Stream a richer, in-context tutor explanation of a selected word or phrase. */
export function explainSelection(text: string, context?: string): AsyncIterable<string> {
  return chatCompletion(lookupMessages(ASK_AI_SYSTEM_PROMPT, text, context), {
    temperature: 0.4,
    maxTokens: 500,
  })
}

/** Collect a short non-streamed answer, with the empty-think prefill so no reasoning leaks. */
export async function completeShort(
  system: string,
  user: string,
  maxTokens: number,
): Promise<string> {
  const out = await collectStream(
    chatCompletion(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
        { role: 'assistant', content: '<think>\n</think>\n' },
      ],
      { stream: true, temperature: 0.2, maxTokens },
    ),
  )
  return out.trim()
}

/** Fallback for the deck card back when dict.cc has no entry: 1-3 English translations. */
export async function translateWord(word: string, context?: string): Promise<string> {
  const ctx = context && context.trim() ? `\nIt appears in: "${context.trim()}"` : ''
  const out = await completeShort(
    'You translate German to English. Given a German word or phrase, respond with ONLY its 1 to 3 most common English translations as a short comma-separated list. No sentences, no notes, no quotes, no punctuation other than the commas.',
    `German: "${word}"${ctx}`,
    60,
  )
  // Keep just the first line and drop any trailing period.
  return out.split('\n')[0]?.replace(/\.$/, '').trim() ?? ''
}

/** A single short, natural example for an Ask-AI deck card: "German sentence — English". */
export async function exampleSentence(text: string, context?: string): Promise<string> {
  const ctx = context && context.trim() ? `\nIt appears in: "${context.trim()}"` : ''
  const out = await completeShort(
    'You are a German tutor. Given a German word or phrase, return ONE short, natural example: a German sentence that uses it, then " — ", then its English translation. Respond with ONLY that single line — no numbering, no labels, no extra text.',
    `Selection: "${text}"${ctx}`,
    120,
  )
  return out.split('\n')[0]?.trim() ?? ''
}

/**
 * One short, encouraging coaching tip about likely pronunciation issues, based on the
 * text diff between the target line and what the speech model heard. Text-only — the
 * model reasons over the transcript, not the audio.
 */
export async function pronunciationTip(
  target: string,
  transcript: string,
  troubleWords: string[],
): Promise<string> {
  const system = `You are a friendly German pronunciation coach for a B1 learner. You are given a target German sentence, what a speech recogniser heard the learner say, and the words that were unclear. In ONE short, encouraging sentence (max 25 words), name the specific German sound(s) likely worth practising (e.g. ü, ö, ch, r, sch, the difference between long and short vowels). Plain text only — no preamble, no lists.`
  const user = `Target: "${target}"
Heard: "${transcript}"
Unclear words: ${troubleWords.length ? troubleWords.join(', ') : 'none'}`
  const raw = await completeShort(system, user, 80)
  // Strip any <think>…</think> block the model echoes from the prefill.
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/?think>/gi, '')
    .trim()
}

/**
 * Decide which substituted words are acceptable German equivalents of the target.
 * Called only for the words that did NOT match, so a clean read never pays for an
 * LLM round-trip. Returns one boolean per pair, in order; on any failure returns
 * all-false so scoring falls back to the strict result.
 */
export async function judgeSynonyms(
  target: string,
  transcript: string,
  pairs: { target: string; spoken: string }[],
): Promise<boolean[]> {
  if (pairs.length === 0) return []
  const system = `You judge German spoken-language exercises. The learner was meant to read a target sentence aloud but said some words differently. For each pair, decide if what the learner SAID is an acceptable German equivalent of the EXPECTED word in this context — i.e. a genuine synonym (e.g. "Meeting" for "Besprechung") or a grammatically required variant of such a synonym (e.g. the article "das" instead of "die" because the synonym has a different gender). Reject wrong vocabulary, different meanings, or mishearings. Respond with ONLY a JSON array of booleans, one per pair, in order. No prose.`
  const user = `Target sentence: "${target}"
Learner said: "${transcript}"
Pairs (expected -> said):
${pairs.map((p, i) => `${i + 1}. "${p.target}" -> "${p.spoken}"`).join('\n')}`
  const raw = await completeShort(system, user, 200)
  const block = raw.match(/\[[\s\S]*\]/)?.[0]
  if (!block) return pairs.map(() => false)
  try {
    const parsed = JSON.parse(block) as unknown
    if (!Array.isArray(parsed)) return pairs.map(() => false)
    return pairs.map((_, i) => parsed[i] === true)
  } catch {
    return pairs.map(() => false)
  }
}

export async function analyzeCorrections(
  userText: string,
  context?: string,
): Promise<CorrectionPayload | null> {
  const systemContent = context
    ? `${CORRECTION_SYSTEM_PROMPT}\n\nAdditional context: ${context}`
    : CORRECTION_SYSTEM_PROMPT

  const userContent = `LEARNER TEXT: ${userText}`

  async function attempt(messages: Pick<Message, 'role' | 'content'>[]): Promise<string | null> {
    try {
      // Prefill the assistant turn with an empty think block so Qwen3-style thinking models
      // skip their internal monologue and go straight to generating the JSON answer.
      const messagesWithPrefill: Pick<Message, 'role' | 'content'>[] = [
        ...messages,
        { role: 'assistant', content: '<think>\n</think>\n' },
      ]
      const out = await collectStream(
        chatCompletion(messagesWithPrefill, { stream: true, temperature: 0, maxTokens: 1024 }),
      )
      return out || null
    } catch {
      return null
    }
  }

  const initialMessages: Pick<Message, 'role' | 'content'>[] = [
    { role: 'system', content: systemContent },
    { role: 'user', content: userContent },
  ]

  const firstRaw = await attempt(initialMessages)
  if (firstRaw) {
    const payload = parseCorrectionPayload(firstRaw)
    if (payload) return payload
  }

  // retry once without the prefill so the model can try a different approach
  const retryMessages: Pick<Message, 'role' | 'content'>[] = [
    ...initialMessages,
    ...(firstRaw ? [{ role: 'assistant' as const, content: firstRaw }] : []),
    {
      role: 'user',
      content: 'Your previous response was not valid JSON. Respond with ONLY the JSON object, nothing else.',
    },
  ]
  const secondRaw = await attempt(retryMessages)
  if (secondRaw) {
    return parseCorrectionPayload(secondRaw)
  }

  return null
}
