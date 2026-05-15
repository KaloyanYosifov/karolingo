# Quickstart: Voice Input with Audio Transcription

**Feature**: `003-voice-audio-input` | **Date**: 2026-05-16 | **Revision**: 2 (mlx_whisper subprocess)

This guide is an end-to-end smoke test for the feature.

---

## Prerequisites

1. `mlx_whisper` installed on the host machine and on `$PATH`: `mlx_whisper --help` should succeed.
2. Model downloaded: `mlx_whisper --model mlx-community/whisper-base-mlx` (first run downloads it automatically).
3. Bun server running: `bun run server`
4. Vite dev server running: `bun run dev`
5. Open `http://localhost:5173/chat/herr-streng` in Chrome.

---

## Scenario 1: Happy Path — Record, Transcribe, Send (P1)

1. On the chat page, locate the mic button (🎤) to the left of the send button.
2. Click the mic button. The browser prompts for microphone permission — allow it.
3. The button turns red and pulses. A timer starts counting.
4. Speak clearly in German: *"Ich lerne Deutsch."*
5. Click the button again to stop recording.
6. The button shows a spinner. The textarea is disabled.
7. Within 5 seconds, the transcribed text appears in the textarea.
8. Press Enter to send.
9. **Expected**: The message is sent to Herr Streng exactly as if typed. The corrections system processes it normally.

---

## Scenario 2: Edit Transcript Before Sending (P2)

1. Follow steps 1–7 from Scenario 1.
2. Before sending, click into the textarea and modify the text.
3. Press Enter to send.
4. **Expected**: The agent receives the edited text, not the raw transcript.

---

## Scenario 3: Microphone Permission Denied (P3 error path)

1. In the browser, block microphone access for `localhost`.
2. Click the mic button.
3. **Expected**: The button returns to idle and an error appears below the input: *"Microphone access is required. Please allow microphone access in your browser."*

---

## Scenario 4: Auto-stop at 60 Seconds

1. Click mic and start recording. Do not click stop.
2. Wait 60 seconds.
3. **Expected**: Recording stops automatically and transcription begins.

---

## Scenario 5: mlx_whisper Unavailable (P3 error path)

1. Temporarily rename `mlx_whisper` binary or unset PATH.
2. Record a short clip and stop.
3. **Expected**: An error appears below the input: *"Could not transcribe audio. Please try again."* The mic button re-enables.

---

## API Smoke Test (terminal)

```bash
# Test with a real audio file:
curl -X POST http://localhost:3001/api/transcribe \
  -F "audio=@/path/to/test.webm;type=audio/webm" \
  -F "language=de"
# Expected: {"text":"..."}  or  {"error":"transcription failed"}

# Validation — missing audio field:
curl -X POST http://localhost:3001/api/transcribe \
  -H "Content-Type: multipart/form-data"
# Expected: 400 {"error":"audio field is required"}

# Validation — wrong content-type:
curl -X POST http://localhost:3001/api/transcribe \
  -H "Content-Type: application/json" -d '{}'
# Expected: 400

# Quick mlx_whisper CLI verification (host terminal, not in Docker):
echo "test" | mlx_whisper --model mlx-community/whisper-base-mlx --help
```

---

## Verify Server Subprocess Execution (server log)

When a transcription request arrives the Bun server logs (stdout) should show:
```
[transcribe] wrote temp file /tmp/whisper-<uuid>.webm
[transcribe] mlx_whisper exited 0, text: "Ich lerne Deutsch."
[transcribe] cleaned up temp files
```
