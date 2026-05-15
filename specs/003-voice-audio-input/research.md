# Research: Voice Input with Audio Transcription

**Feature**: `003-voice-audio-input` | **Date**: 2026-05-16 | **Revision**: 2 (mlx_whisper subprocess)

---

## Decision 1: Transcription via mlx_whisper Subprocess

**Decision**: The Bun backend runs `mlx_whisper --model mlx-community/whisper-base-mlx <tempfile>` as a subprocess using `Bun.spawn()`. The transcript is read from stdout, timestamps are stripped, and the plain text is returned to the frontend.

**Rationale**:
- `mlx_whisper` is already installed on the host — zero setup required.
- Apple MLX Whisper runs natively on Apple Silicon at full speed; no HTTP round-trip to a remote API, no port exposure.
- `Bun.spawn()` is a first-class Bun API, available with zero extra dependencies.
- The model `mlx-community/whisper-base-mlx` is fast (base model) and sufficient for B1 German sentence-length input.

**Alternatives considered**:
- **OpenAI-compatible `/v1/audio/transcriptions` HTTP call**: Originally planned, but the local LLM at port 6003 is a text model (Qwen3), not Whisper. Rejected.
- **Browser Web Speech API**: Chrome-only reliable German support. No offline. Rejected as primary.

---

## Decision 2: mlx_whisper Output Parsing

**Decision**: Run the command with `--output_format txt` and capture the text output file from the output directory, or capture raw stdout and strip timestamp lines matching the pattern `[HH:MM:SS.mmm --> HH:MM:SS.mmm]`.

**Rationale**: mlx_whisper by default writes output files to the current directory. For a server, it is cleaner to write to a dedicated temp directory (`/tmp`) via `--output_dir /tmp`, then read the generated `.txt` file, then delete it along with the input audio temp file.

**Implementation pattern**:
```
1. Write audio blob → /tmp/whisper-<uuid>.webm
2. Run: mlx_whisper --model mlx-community/whisper-base-mlx
         --output_format txt --output_dir /tmp
         /tmp/whisper-<uuid>.webm
3. Read: /tmp/whisper-<uuid>.txt
4. Return text contents (trimmed)
5. Delete both /tmp/whisper-<uuid>.webm and /tmp/whisper-<uuid>.txt
```

**Alternatives considered**:
- **Parse stdout directly**: mlx_whisper stdout format is less predictable across versions. The `.txt` output file is cleaner and version-stable.

---

## Decision 3: Temp File Handling and Cleanup

**Decision**: Use `crypto.randomUUID()` for unique temp file names. Cleanup runs in a `finally` block so files are always deleted even on errors.

**Rationale**: The server is a single-user local app — temp file collision is extremely unlikely, but UUIDs are the safest zero-effort solution. Always-cleanup prevents disk leakage from error paths.

**Security note**: Temp files are written to `/tmp` which is local to the machine running the Bun server. No audio ever leaves the local machine.

---

## Decision 4: Audio Capture in the Browser

**Decision**: Use the native `MediaRecorder` API. No new frontend npm dependencies. Record until the user stops (or 60-second cap), collect chunks into a `Blob`, POST as `multipart/form-data` to `/api/transcribe`.

**Rationale**: `MediaRecorder` is available in all target browsers (Chrome, Firefox, Safari 14.1+). The resulting blob is forwarded as-is to mlx_whisper which handles webm/opus natively.

---

## Decision 5: Frontend Voice Button Integration

**Decision**: `VoiceInputButton.vue` lives inside `ChatInput.vue` as a sibling to the send button. On `transcript-ready`, the transcript populates the existing `text` ref — the user edits and sends manually.

**Rationale**: The `prefillText` prop mechanism already exists in `ChatInput.vue`; placing the button inline is simpler than threading events through `ChatView.vue`. The existing `disabled` prop gates the button consistently.

---

## Security Notes

- Audio blob validated at `/api/transcribe`: Content-Type `multipart/form-data`, size ≤ 10 MB, MIME type allowlist before any subprocess is spawned.
- The subprocess command is constructed with a hardcoded model name and a UUID-based temp file path — no user input is ever interpolated into the shell command (no injection risk).
- Temp files are always deleted in `finally`.
- No audio is persisted beyond the lifetime of a single `/api/transcribe` request.
