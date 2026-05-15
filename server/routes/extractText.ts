import { LLM_BASE_URL, LLM_MODEL } from '../config'

interface ExtractTextRequest {
  text?: string
  focusAreas?: string[]
}

export async function handleExtractText(req: Request): Promise<Response> {
  let body: ExtractTextRequest
  try {
    body = await req.json()
  } catch {
    return jsonError('Invalid JSON', 400)
  }

  const { text, focusAreas = ['vocabulary', 'sentences', 'phrases'] } = body

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return jsonError('text is required', 400)
  }

  const prompt = buildExtractionPrompt(text, focusAreas)

  const result = await callLLM(prompt)
  if (!result) {
    return jsonError('LLM extraction failed', 502)
  }

  const parsed = tryParseJSON(result)
  if (!parsed) {
    const retry = await callLLM(prompt + '\n\nIMPORTANT: Respond ONLY with valid JSON, no explanation.')
    if (!retry) return jsonError('Extraction failed after retry', 422)

    const retryParsed = tryParseJSON(retry)
    if (!retryParsed) return jsonError('Could not parse extraction result', 422)

    return new Response(JSON.stringify(retryParsed), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify(parsed), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function buildExtractionPrompt(text: string, focusAreas: string[]): string {
  return `Extract German learning content from the following text. Respond ONLY with JSON in this exact format:
{
  "words": [{"german": "...", "english": "...", "partOfSpeech": "noun|verb|adjective|adverb", "gender": "der|die|das|null", "exampleSentence": "...", "exampleTranslation": "...", "category": "..."}],
  "sentences": [{"english": "...", "german": "...", "grammarFocus": "..."}],
  "phrases": [{"german": "...", "literalTranslation": "...", "meaning": "...", "usageContext": "...", "category": "greetings|reactions|opinions|slang|idioms|filler-words"}]
}

Focus on: ${focusAreas.join(', ')}

Text to analyze:
${text.slice(0, 3000)}`
}

async function callLLM(prompt: string): Promise<string | null> {
  try {
    const response = await fetch(`${LLM_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: [{ role: 'user', content: prompt }],
        stream: false,
        temperature: 0.3,
        max_tokens: 8192,
      }),
    })

    if (!response.ok) return null
    const data = await response.json()
    return data.choices?.[0]?.message?.content ?? null
  } catch {
    return null
  }
}

function tryParseJSON(text: string): unknown {
  try {
    const match = text.match(/\{[\s\S]*\}/)
    if (match) return JSON.parse(match[0])
    return JSON.parse(text)
  } catch {
    return null
  }
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
