import { json } from '../utils/http'
import { whisperAvailable } from '../utils/whisper'

export async function handleHealth(_req: Request): Promise<Response> {
  return json({ ok: true, voice: whisperAvailable() })
}
