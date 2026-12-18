import { EXTRACT_LLM_TIMEOUT_MS } from '../config'
import { json, jsonError } from '../utils/http'
import { runClaude } from '../utils/claude'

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

    return json(retryParsed)
  }

  return json(parsed)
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
    return await runClaude({
      system: 'You extract German learning content from texts and answer with JSON only.',
      prompt,
      timeoutMs: EXTRACT_LLM_TIMEOUT_MS,
    })
  } catch (err) {
    console.error('[extract-text]', err)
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
