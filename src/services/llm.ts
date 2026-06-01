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

export async function chatCompletionText(
  messages: Pick<Message, 'role' | 'content'>[],
  options: Omit<ChatOptions, 'stream'> = {},
): Promise<string> {
  const chunks: string[] = []
  for await (const chunk of chatCompletion(messages, { ...options, stream: false })) {
    chunks.push(chunk)
  }
  return chunks.join('')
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
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    const parsed = JSON.parse(jsonMatch?.[0] ?? raw)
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
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return null
  try {
    const parsed = JSON.parse(jsonMatch[0])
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

const DICTIONARY_SYSTEM_PROMPT = `You are a German tutor helping an English-speaking learner (around level B1).
You will be given a German word (or short item) and the sentence it appeared in. A dictionary already lists the translations alongside your answer, so DO NOT list translations or repeat a glossary.

Instead, write a SHORT note for the back of a flashcard:
- 1-2 plain English sentences on what the word means and its nuance/usage in this context (mention part of speech, and for nouns the article der/die/das, if helpful).
- Then ONE example: a short German sentence, then its English translation.

Rules:
- Under ~50 words total.
- Plain text only. No markdown headings, no preamble — answer directly. Put the example on its own line.`

const ASK_AI_SYSTEM_PROMPT = `You are a friendly, encouraging German tutor helping an English-speaking learner (around level B1).
The learner selected a German word or phrase from the conversation and wants to understand it. You will receive the selection and the sentence it appeared in.

Explain in ENGLISH:
- what the selection means in this specific context
- if it is an idiom or fixed expression, a brief literal note so it is memorable
- how it is typically used, with one short additional example (German + its English translation)

Rules:
- Use the context to choose the right meaning.
- Be warm and clear but concise — under ~120 words.
- Plain text only. No markdown headings and no preamble — start straight with the explanation.`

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
      const chunks: string[] = []
      for await (const chunk of chatCompletion(messagesWithPrefill, { stream: true, temperature: 0, maxTokens: 1024 })) {
        chunks.push(chunk)
      }
      return chunks.join('') || null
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
