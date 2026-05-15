# Contract: VoiceInputButton Component

**Type**: Vue 3 Component
**Location**: `src/components/chat/VoiceInputButton.vue`
**Feature**: `003-voice-audio-input`

---

## Props

| Prop       | Type    | Default | Description                                              |
|------------|---------|---------|----------------------------------------------------------|
| `disabled` | boolean | `false` | When true, the button is non-interactive (chat waiting). |

---

## Emits

| Event               | Payload  | When fired                                              |
|---------------------|----------|---------------------------------------------------------|
| `transcript-ready`  | `string` | Transcription succeeded; payload is the transcript text |
| `error`             | `string` | Any failure (mic denied, transcription failed, etc.); payload is a human-readable message |

---

## Internal State Machine

```
idle ──(click)──► recording ──(click / 60s timeout)──► transcribing ──► idle
                                                                     └──► error (emits 'error', returns to idle)
```

### State: `idle`

- Button shows mic icon, normal colour.
- Clicking requests microphone permission and starts `MediaRecorder`.
- If permission is denied → emit `error("Microphone access is required. Please allow microphone access in your browser.")` — stay in `idle`.

### State: `recording`

- Button shows pulsing red mic icon and elapsed time counter (e.g. `0:12`).
- Clicking stops `MediaRecorder` → transition to `transcribing`.
- After 60 seconds → auto-stop → transition to `transcribing`.
- Button is **not** disabled — user must be able to click to stop.

### State: `transcribing`

- Button shows a spinner (replacing mic icon).
- Button is disabled. Chat textarea is effectively disabled (parent controls this via `disabled` prop — parent should set `disabled=true` while awaiting `transcript-ready` or `error`).
- On success → emit `transcript-ready(text)` → transition to `idle`.
- On failure → emit `error("Could not transcribe audio. Please try again.")` → transition to `idle`.

### State: `error`

- Not a persistent state: the error is emitted and the component returns to `idle` immediately.
- The parent (`ChatInput.vue`) is responsible for displaying the error.

---

## Integration with ChatInput.vue

`ChatInput.vue` hosts the component inline, adjacent to the send button:

```html
<VoiceInputButton
  :disabled="disabled"
  @transcript-ready="text = $event"
  @error="voiceError = $event"
/>
```

- `@transcript-ready` → sets `text` ref (textarea content); user reviews and sends manually.
- `@error` → sets `voiceError` ref; shown as an inline error below the input.

---

## Accessibility

- Button MUST have an `aria-label` that reflects current state: `"Start recording"` / `"Stop recording"` / `"Transcribing…"`.
- Button MUST be focusable and operable via keyboard (Space/Enter to toggle).
- The recording timer MUST be announced via `aria-live="polite"` for screen-reader users.
