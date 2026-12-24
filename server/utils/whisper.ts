import { unlink } from 'node:fs/promises'
import { WHISPER_MODEL, WHISPER_TIMEOUT_MS } from '../config'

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

const ALLOWED_LANGUAGES = new Set([
  'de', 'en', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'ru', 'ja', 'zh', 'ko', 'ar', 'tr',
])

export interface WhisperWord {
  word: string
  start: number
  end: number
  probability: number
}

export interface WhisperResult {
  text: string
  words: WhisperWord[]
  segments: { avgLogprob: number; noSpeechProb: number }[]
}

interface AudioRequest {
  buffer: ArrayBuffer
  ext: string
  language: string
}

export type ParseResult =
  | { ok: true; value: AudioRequest }
  | { ok: false; status: number; error: string }

export type WhisperResponse =
  | { ok: true; result: WhisperResult }
  | { ok: false; status: number; error: string }

/** Reports if the mlx_whisper command is on the PATH. */
export function whisperAvailable(): boolean {
  return Bun.which('mlx_whisper') !== null
}

/** Validate a multipart audio upload shared by /api/transcribe and /api/pronounce. */
export async function parseAudioRequest(req: Request): Promise<ParseResult> {
  const contentType = req.headers.get('content-type') ?? ''
  if (!contentType.includes('multipart/form-data')) {
    return { ok: false, status: 400, error: 'multipart/form-data required' }
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return { ok: false, status: 400, error: 'failed to parse form data' }
  }

  const audioFile = form.get('audio')
  if (!audioFile || !(audioFile instanceof File)) {
    return { ok: false, status: 400, error: 'audio field is required' }
  }
  if (audioFile.size > MAX_AUDIO_BYTES) {
    return { ok: false, status: 400, error: 'audio exceeds 10 MB limit' }
  }

  const mimeType = audioFile.type.split(';')[0].trim()
  const ext = ALLOWED_MIMES[mimeType]
  if (!ext) {
    return { ok: false, status: 400, error: `unsupported audio type: ${mimeType}` }
  }

  const rawLang = (form.get('language') as string | null) ?? 'de'
  const language = ALLOWED_LANGUAGES.has(rawLang) ? rawLang : 'de'

  return { ok: true, value: { buffer: await audioFile.arrayBuffer(), ext, language } }
}

/** Pull per-word entries out of the mlx_whisper JSON segments, defensively. */
function extractWords(segments: unknown): WhisperWord[] {
  if (!Array.isArray(segments)) return []
  const words: WhisperWord[] = []
  for (const seg of segments) {
    const segWords = (seg as { words?: unknown }).words
    if (!Array.isArray(segWords)) continue
    for (const w of segWords) {
      const word = w as Record<string, unknown>
      if (typeof word.word !== 'string') continue
      words.push({
        word: word.word.trim(),
        start: typeof word.start === 'number' ? word.start : 0,
        end: typeof word.end === 'number' ? word.end : 0,
        probability: typeof word.probability === 'number' ? word.probability : 0,
      })
    }
  }
  return words
}

function extractSegments(segments: unknown): WhisperResult['segments'] {
  if (!Array.isArray(segments)) return []
  return segments.map((seg) => {
    const s = seg as Record<string, unknown>
    return {
      avgLogprob: typeof s.avg_logprob === 'number' ? s.avg_logprob : 0,
      noSpeechProb: typeof s.no_speech_prob === 'number' ? s.no_speech_prob : 0,
    }
  })
}

/**
 * Run mlx_whisper over an audio buffer. With `wordTimestamps`, emits JSON and returns
 * per-word probabilities; otherwise returns plain text only. Owns the temp-file lifecycle.
 */
export async function runWhisper(
  buffer: ArrayBuffer,
  ext: string,
  opts: { language: string; wordTimestamps?: boolean },
): Promise<WhisperResponse> {
  const id = crypto.randomUUID()
  const audioPath = `/tmp/whisper-${id}.${ext}`
  const outFormat = opts.wordTimestamps ? 'json' : 'txt'
  const outPath = `/tmp/whisper-${id}.${outFormat}`

  try {
    await Bun.write(audioPath, buffer)

    let timedOut = false
    const proc = Bun.spawn(
      [
        'mlx_whisper',
        '--model', WHISPER_MODEL,
        '--language', opts.language,
        '--output-format', outFormat,
        '--output-dir', '/tmp',
        ...(opts.wordTimestamps ? ['--word-timestamps', 'True'] : []),
        audioPath,
      ],
      { stdout: 'pipe', stderr: 'pipe' },
    )

    const timeoutHandle = setTimeout(() => {
      timedOut = true
      proc.kill()
    }, WHISPER_TIMEOUT_MS)

    const stderrPromise = new Response(proc.stderr).text()
    const exitCode = await proc.exited
    clearTimeout(timeoutHandle)
    const stderr = await stderrPromise

    if (timedOut) {
      return { ok: false, status: 504, error: 'transcription timed out' }
    }
    if (exitCode !== 0) {
      console.error('[whisper] mlx_whisper failed (exit', exitCode, '):', stderr.trim())
      return { ok: false, status: 502, error: 'transcription failed' }
    }

    if (!opts.wordTimestamps) {
      const text = (await Bun.file(outPath).text()).trim()
      return { ok: true, result: { text, words: [], segments: [] } }
    }

    const raw = await Bun.file(outPath).text()
    let parsed: Record<string, unknown> = {}
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>
    } catch {
      // Word data unavailable — degrade to whole-line text only.
    }
    const text = typeof parsed.text === 'string' ? parsed.text.trim() : ''
    return {
      ok: true,
      result: {
        text,
        words: extractWords(parsed.segments),
        segments: extractSegments(parsed.segments),
      },
    }
  } finally {
    try { await unlink(audioPath) } catch {}
    try { await unlink(outPath) } catch {}
  }
}
