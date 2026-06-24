# Contract: POST /api/pronounce

Transcribe a short audio recording and return per-word recognition detail. Target-agnostic — the client supplies no target text; comparison happens client-side.

## Request

- **Method**: `POST`
- **Path**: `/api/pronounce`
- **Content-Type**: `multipart/form-data`
- **Fields**:
  | Field | Type | Required | Notes |
  |-------|------|----------|-------|
  | audio | File | yes | Recorded audio blob; allowed mimes reuse the transcribe allow-list (`audio/webm`, `audio/ogg`, `audio/mp4`, `audio/wav`, `audio/mpeg`, `audio/m4a`, `video/webm`, `video/ogg`) |
  | language | string | no | ISO code; validated against the existing allow-list; defaults to `de` |

- **Limits**: audio ≤ 10 MB (`MAX_AUDIO_BYTES`); route registered with `skipBodyLimit: true` (multipart, like `/api/transcribe`); subprocess bounded by `WHISPER_TIMEOUT_MS`.

## Response — 200 OK

```json
{
  "text": "Ich hätte gern einen Kaffee.",
  "words": [
    { "word": "Ich", "start": 0.0, "end": 0.22, "probability": 0.98 },
    { "word": "hätte", "start": 0.22, "end": 0.51, "probability": 0.61 }
  ],
  "segments": [
    { "avg_logprob": -0.21, "no_speech_prob": 0.01 }
  ]
}
```

- `words` MAY be an empty array if word timestamps are unavailable from the model output (defensive fallback); `text` is always present.

## Errors

| Status | Condition | Body |
|--------|-----------|------|
| 400 | not multipart / missing `audio` / unsupported mime / audio too large | `{ "error": string }` |
| 502 | `mlx_whisper` exited non-zero | `{ "error": "transcription failed" }` |
| 504 | transcription exceeded `WHISPER_TIMEOUT_MS` | `{ "error": "transcription timed out" }` |

## Behavior / invariants

- Audio is written to a per-request `/tmp` file and removed in a `finally` block (no residue), reusing the `transcribe.ts` pattern.
- `mlx_whisper` is invoked with fixed flags plus `--word-timestamps True --output-format json`; arguments are not user-controlled beyond the validated `language` and the server-generated temp path.
- JSON output is parsed defensively: missing `words`/`segments` fields degrade to `[]` rather than throwing.
- CORS handled by the central handler in `server/index.ts` (existing allow-list).

## Client consumer

`apiPronounce(blob: Blob, language = 'de'): Promise<PronounceResponse>` in `src/services/api.ts`, mirroring `apiTranscribe`.
