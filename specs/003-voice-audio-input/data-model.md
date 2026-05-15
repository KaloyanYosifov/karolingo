# Data Model: Voice Input with Audio Transcription

**Feature**: `003-voice-audio-input` | **Date**: 2026-05-16

---

## Entities

### AudioRecording *(in-memory only, not persisted)*

Represents a captured audio clip while it is in transit between the browser and the transcription service.

| Field       | Type     | Constraints                          | Notes                                              |
|-------------|----------|--------------------------------------|----------------------------------------------------|
| `blob`      | Blob     | required, size ≤ 10 MB               | Raw audio bytes from MediaRecorder                 |
| `mimeType`  | string   | required, allowlist: webm/ogg/mp4/wav| MIME type reported by MediaRecorder                |
| `duration`  | number   | required, 0 < duration ≤ 60          | Duration in seconds                                |
| `language`  | string   | default: `"de"`                      | BCP-47 language hint sent to transcription service |

**Lifecycle**: Created when recording stops. Sent to `/api/transcribe`. Discarded immediately after the response is received (success or error). Never written to disk or SQLite.

---

### Transcript *(in-memory, not persisted independently)*

The text result returned by the transcription service.

| Field     | Type    | Constraints | Notes                                              |
|-----------|---------|-------------|----------------------------------------------------|
| `text`    | string  | required    | The transcribed text, trimmed                      |
| `language`| string  | optional    | Language detected by the transcription service     |

**Lifecycle**: Created from the `/api/transcribe` response. Placed into the chat input field. Once the user sends the message, the transcript text becomes a regular chat message and is handled by the existing message/correction pipeline. Not stored separately.

---

## State Machine: VoiceInput

The voice button manages a linear state machine. No state is persisted — it resets on page reload.

```
         click mic          recording stops
  idle ─────────────► recording ──────────► transcribing
   ▲                                              │
   └──────────────────────────────────────────────┘
          transcript placed in input / error shown
```

| State          | UI Indicator                        | Input Disabled | Mic Button Disabled |
|----------------|-------------------------------------|----------------|---------------------|
| `idle`         | Mic icon (normal)                   | No             | No (unless chat waiting) |
| `recording`    | Pulsing red mic icon, timer         | No             | No (click to stop)  |
| `transcribing` | Spinner on mic icon                 | Yes            | Yes                 |
| `error`        | Error toast / inline message        | No             | No                  |

---

## Existing Entities (unchanged)

The transcript text flows into the existing pipeline without modification:

- **`MessageWithCorrections`** — the sent message becomes one of these, with `correctionsStatus: 'pending'`, exactly as a typed message does.
- **`MistakeEntry`** — populated by the corrections pipeline if errors are found in the transcribed text.
- **`AgentMemory`** — the conversation history receives the message normally.

No schema changes to the SQLite database are required for this feature.
