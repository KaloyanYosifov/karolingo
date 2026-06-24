import { json } from '../utils/http'
import { parseAudioRequest, runWhisper } from '../utils/whisper'

export async function handleTranscribe(req: Request): Promise<Response> {
  const parsed = await parseAudioRequest(req)
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status)

  const out = await runWhisper(parsed.value.buffer, parsed.value.ext, {
    language: parsed.value.language,
    wordTimestamps: false,
  })
  if (!out.ok) return json({ error: out.error }, out.status)

  return json({ text: out.result.text })
}
