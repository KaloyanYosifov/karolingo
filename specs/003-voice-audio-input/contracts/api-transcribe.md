# Contract: POST /api/transcribe

**Type**: REST API Endpoint (Bun backend)
**Feature**: `003-voice-audio-input` | **Revision**: 2 (mlx_whisper subprocess)

---

## Request

**Method**: `POST`
**Path**: `/api/transcribe`
**Content-Type**: `multipart/form-data`

### Form Fields

| Field      | Type        | Required | Constraints                                                                         |
|------------|-------------|----------|-------------------------------------------------------------------------------------|
| `audio`    | File (Blob) | Yes      | Max 10 MB. Allowed MIME: `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/wav`, `audio/mpeg`, `audio/m4a` |
| `language` | string      | No       | BCP-47 language code hint, default `"de"`. Passed to mlx_whisper `--language` flag. |

### Example (fetch)

```js
const form = new FormData()
form.append('audio', audioBlob, 'recording.webm')
form.append('language', 'de')
fetch('/api/transcribe', { method: 'POST', body: form })
```

---

## Response

### 200 OK — Transcription successful

```json
{ "text": "Ich gehe heute in die Schule." }
```

| Field  | Type   | Notes                                                              |
|--------|--------|--------------------------------------------------------------------|
| `text` | string | Trimmed transcribed text. Empty string if audio contained only silence. |

### 400 Bad Request — Validation failure

```json
{ "error": "audio field is required" }
{ "error": "audio exceeds 10 MB limit" }
{ "error": "unsupported audio type: audio/x-custom" }
```

### 502 Bad Gateway — mlx_whisper failed or not found

```json
{ "error": "transcription failed" }
```

### 504 Gateway Timeout — mlx_whisper timed out

```json
{ "error": "transcription timed out" }
```

---

## Server-Side Behaviour

```
1. Validate Content-Type is multipart/form-data
2. Parse `audio` field — reject if missing, > 10 MB, or disallowed MIME type
3. Write audio bytes to /tmp/whisper-<uuid>.<ext>
4. Spawn subprocess:
     mlx_whisper --model mlx-community/whisper-base-mlx \
                 --language <language> \
                 --output_format txt \
                 --output_dir /tmp \
                 /tmp/whisper-<uuid>.<ext>
5. Wait for process exit (timeout: 60 s)
6. Read /tmp/whisper-<uuid>.txt
7. Return { "text": "<contents trimmed>" }
8. [finally] Delete /tmp/whisper-<uuid>.<ext> and /tmp/whisper-<uuid>.txt
```

---

## Security Requirements

- File size MUST be validated before writing to disk (reject at > 10 MB).
- MIME type MUST be checked against the allowlist before writing to disk.
- The subprocess command MUST be constructed as a string array (no shell interpolation) to prevent command injection.
- Temp file names MUST use `crypto.randomUUID()` — no user-supplied filenames used in any path.
- Both temp files MUST be deleted in a `finally` block.
- Endpoint MUST include `Access-Control-Allow-Origin: *` header consistent with other API routes.
