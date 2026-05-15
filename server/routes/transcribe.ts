import { unlink } from 'node:fs/promises'
import { WHISPER_MODEL, WHISPER_TIMEOUT_MS } from '../config'

const EXTRA_HEADERS: Record<string, string> = {}
const MAX_AUDIO_BYTES = 10 * 1024 * 1024

const ALLOWED_MIMES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'mp4',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/m4a': 'm4a',
  // Chrome labels audio-only WebM recordings as video/webm
  'video/webm': 'webm',
  'video/ogg': 'ogg',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...EXTRA_HEADERS },
  })
}

export async function handleTranscribe(req: Request): Promise<Response> {
  const contentType = req.headers.get('content-type') ?? ''
  if (!contentType.includes('multipart/form-data')) {
    return json({ error: 'multipart/form-data required' }, 400)
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return json({ error: 'failed to parse form data' }, 400)
  }

  const audioFile = form.get('audio')
  if (!audioFile || !(audioFile instanceof File)) {
    return json({ error: 'audio field is required' }, 400)
  }
  if (audioFile.size > MAX_AUDIO_BYTES) {
    return json({ error: 'audio exceeds 10 MB limit' }, 400)
  }

  const mimeType = audioFile.type.split(';')[0].trim()
  const ext = ALLOWED_MIMES[mimeType]
  if (!ext) {
    return json({ error: `unsupported audio type: ${mimeType}` }, 400)
  }

  const ALLOWED_LANGUAGES = new Set(['de', 'en', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'ru', 'ja', 'zh', 'ko', 'ar', 'tr'])
  const rawLang = (form.get('language') as string | null) ?? 'de'
  const language = ALLOWED_LANGUAGES.has(rawLang) ? rawLang : 'de'
  const id = crypto.randomUUID()
  const audioPath = `/tmp/whisper-${id}.${ext}`
  const txtPath = `/tmp/whisper-${id}.txt`

  try {
    await Bun.write(audioPath, await audioFile.arrayBuffer())

    let timedOut = false
    const proc = Bun.spawn(
      [
        'mlx_whisper',
        '--model', WHISPER_MODEL,
        '--language', language,
        '--output-format', 'txt',
        '--output-dir', '/tmp',
        audioPath,
      ],
      { stdout: 'pipe', stderr: 'pipe' },
    )

    const timeoutHandle = setTimeout(() => {
      timedOut = true
      proc.kill()
    }, WHISPER_TIMEOUT_MS)

    // Collect stderr concurrently so it never blocks the subprocess
    const stderrPromise = new Response(proc.stderr).text()
    const exitCode = await proc.exited
    clearTimeout(timeoutHandle)
    const stderr = await stderrPromise

    if (timedOut) {
      return json({ error: 'transcription timed out' }, 504)
    }
    if (exitCode !== 0) {
      console.error('[transcribe] mlx_whisper failed (exit', exitCode, '):', stderr.trim())
      return json({ error: 'transcription failed' }, 502)
    }

    const text = (await Bun.file(txtPath).text()).trim()
    console.log(`[transcribe] mlx_whisper exited 0, text: "${text.slice(0, 80)}"`)
    return json({ text })
  } finally {
    try { await unlink(audioPath) } catch {}
    try { await unlink(txtPath) } catch {}
    console.log('[transcribe] cleaned up temp files')
  }
}
