# Implementation Plan: Voice Input with Audio Transcription

**Branch**: `003-voice-audio-input` | **Date**: 2026-05-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-voice-audio-input/spec.md`

## Summary

Add a microphone button to the chat input. The browser records audio via `MediaRecorder`, POSTs the blob to a new Bun endpoint (`POST /api/transcribe`), which writes it to a temp file and runs `mlx_whisper --model mlx-community/whisper-base-mlx` as a subprocess. The transcript text is returned to the frontend, placed into the editable chat textarea, and sent by the user normally. The existing corrections and mistake-log pipeline processes voice-initiated messages identically to typed ones. Zero new npm dependencies.

## Technical Context

**Language/Version**: TypeScript 6 (Vue 3 SPA frontend) + Bun runtime (backend server)

**Primary Dependencies**: Vue 3, Pinia, Vite (frontend — existing); Bun built-ins only (backend — `Bun.spawn`, `Bun.write`, `Bun.file`, `crypto.randomUUID`)

**External Tool**: `mlx_whisper` CLI, model `mlx-community/whisper-base-mlx` — pre-installed on host, invoked as a subprocess

**Storage**: No new storage. Audio temp files in `/tmp`, deleted after each request. Transcript text flows through existing SQLite pipeline unchanged.

**Testing**: Vitest (unit, route handler), `@vue/test-utils` (VoiceInputButton states), `@playwright/test` (e2e)

**Target Platform**: macOS (Apple Silicon, for mlx_whisper); Bun server on host (not inside Docker container); Chrome/Firefox/Safari frontend

**Performance Goals**: Full transcript returned within 5 seconds of recording stop (SC-001); mic button responds within 100 ms

**Constraints**: Audio ≤ 10 MB per request; recording capped at 60 seconds; no new npm runtime dependencies; no audio persisted after request completes; subprocess command uses array form (no shell interpolation)

**Scale/Scope**: Single-user local learning app; one transcription subprocess at a time

## Constitution Check

*GATE: Must pass before implementation. Re-checked after design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Security-First | ✅ PASS | File size and MIME validated before disk write. Subprocess command is an array (no shell injection). Temp files always deleted in `finally`. No user input interpolated into command. |
| II. Performance | ✅ PASS | 5-second budget defined (SC-001). Single subprocess per request. Temp file I/O is minimal. |
| III. Dependency Safety | ✅ PASS | Zero new npm packages. `Bun.spawn`, `FormData`, `MediaRecorder` are all runtime built-ins. `mlx_whisper` is a host tool, not a package dependency. |
| IV. Test-First | ✅ PASS | Unit tests for route validation and subprocess error handling; component tests for VoiceInputButton state machine — both written before implementation tasks. |
| V. Specification Compliance | ✅ PASS | All FR-001–FR-014 and SC-001–SC-005 traceable to implementation tasks. |

## Project Structure

### Documentation (this feature)

```text
specs/003-voice-audio-input/
├── plan.md              # This file
├── research.md          # Architecture decisions (mlx_whisper subprocess approach)
├── data-model.md        # Entities: AudioRecording, Transcript, state machine
├── quickstart.md        # 5 smoke-test scenarios + API curl tests
├── contracts/
│   ├── api-transcribe.md          # POST /api/transcribe (multipart → subprocess → text)
│   └── ui-voice-input-button.md   # VoiceInputButton props, emits, state machine
└── tasks.md             # Created by /speckit-tasks
```

### Source Code (repository root)

```text
server/
├── config.ts                        # + WHISPER_MODEL, WHISPER_TIMEOUT_MS
├── routes/
│   └── transcribe.ts                # NEW — POST /api/transcribe handler
└── index.ts                         # + register /api/transcribe route

src/
├── components/
│   └── chat/
│       ├── VoiceInputButton.vue     # NEW — mic button, 4-state machine
│       └── ChatInput.vue            # MODIFIED — embed VoiceInputButton, show voice errors
└── services/
    └── api.ts                       # + apiTranscribe(blob, language?) helper

src/__tests__/
├── VoiceInputButton.test.ts         # NEW — state machine unit tests
└── transcribe.test.ts               # NEW — route validation + subprocess error tests
```

**Structure Decision**: Extends the existing web application layout (Bun backend + Vue SPA). Two new source files (`transcribe.ts`, `VoiceInputButton.vue`), two modified files (`ChatInput.vue`, `config.ts`, `index.ts`, `api.ts`). No new directories.

## Key Implementation Details

### `server/routes/transcribe.ts`

```
POST /api/transcribe (multipart/form-data)
  1. Validate Content-Type, audio field presence, size ≤ 10 MB, MIME allowlist
  2. Derive extension from MIME type (webm → .webm, ogg → .ogg, mp4 → .mp4, etc.)
  3. id = crypto.randomUUID()
     audioPath = `/tmp/whisper-${id}.${ext}`
     txtPath   = `/tmp/whisper-${id}.txt`
  4. await Bun.write(audioPath, audioArrayBuffer)
  5. proc = Bun.spawn([
       'mlx_whisper',
       '--model', WHISPER_MODEL,         // 'mlx-community/whisper-base-mlx'
       '--language', language ?? 'de',
       '--output_format', 'txt',
       '--output_dir', '/tmp',
       audioPath
     ], { stdout: 'pipe', stderr: 'pipe' })
  6. await Promise.race([proc.exited, timeout(WHISPER_TIMEOUT_MS)])
  7. if exit code ≠ 0 → 502
  8. text = await Bun.file(txtPath).text()
  9. return 200 { text: text.trim() }
  finally: delete audioPath, txtPath (ignore errors)
```

### `src/components/chat/VoiceInputButton.vue`

State machine via a `state` ref: `'idle' | 'recording' | 'transcribing' | 'error'`

- **idle**: mic icon, enabled
- **recording**: pulsing red icon + elapsed timer (`setInterval`), auto-stop at 60 s
- **transcribing**: spinner icon, disabled
- On transcript → emit `transcript-ready(text)` → back to idle
- On any error → emit `error(message)` → back to idle

### `src/components/chat/ChatInput.vue` changes

```diff
+ import VoiceInputButton from './VoiceInputButton.vue'
+ const voiceError = ref('')

  <div class="chat-input-wrap">
    <textarea ... />
+   <VoiceInputButton
+     :disabled="disabled"
+     @transcript-ready="text = $event; voiceError = ''"
+     @error="voiceError = $event"
+   />
    <button class="send-btn" ...>➤</button>
  </div>
+ <p v-if="voiceError" class="voice-error">{{ voiceError }}</p>
```

### `server/config.ts` additions

```ts
export const WHISPER_MODEL = process.env.WHISPER_MODEL ?? 'mlx-community/whisper-base-mlx'
export const WHISPER_TIMEOUT_MS = 60_000
```
