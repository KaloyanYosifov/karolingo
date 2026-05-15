# Tasks: Voice Input with Audio Transcription

**Input**: Design documents from `specs/003-voice-audio-input/`

**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Branch**: `003-voice-audio-input`

---

## Phase 1: Setup

**Purpose**: Extend server config with Whisper constants — no new files, no structural changes.

- [X] T001 Add `WHISPER_MODEL` (`'mlx-community/whisper-base-mlx'`) and `WHISPER_TIMEOUT_MS` (`60_000`) exports to `server/config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Backend transcription pipeline and frontend API helper — both must exist before any UI work begins.

**⚠️ CRITICAL**: US1, US2, US3 all depend on this phase completing first.

- [X] T002 Create `server/routes/transcribe.ts` — `handleTranscribe(req)`: parse multipart body, validate `audio` field (required, ≤ 10 MB, MIME allowlist: webm/ogg/mp4/wav/mpeg/m4a), derive file extension from MIME, write audio bytes to `/tmp/whisper-<uuid>.<ext>` via `Bun.write`, spawn `['mlx_whisper', '--model', WHISPER_MODEL, '--language', language ?? 'de', '--output_format', 'txt', '--output_dir', '/tmp', audioPath]` via `Bun.spawn`, race against `WHISPER_TIMEOUT_MS` timeout, read `/tmp/whisper-<uuid>.txt` via `Bun.file(...).text()`, return `{ text }` with CORS header; delete both temp files in `finally` block; return 400/502/504 on failure cases per `contracts/api-transcribe.md`

- [X] T003 Register `/api/transcribe` route in `server/index.ts` — import `handleTranscribe` from `'./routes/transcribe'`, add `if (path === '/api/transcribe' && req.method === 'POST') return handleTranscribe(req)` block before the 404 fallback; add `'POST'` to the OPTIONS allowed methods list

- [X] T004 [P] Add `apiTranscribe(blob: Blob, language?: string): Promise<string>` helper to `src/services/api.ts` — build `FormData` with `audio` blob and optional `language` field, POST to `${BASE}/api/transcribe`, throw descriptive error on non-200 response, return `data.text`

**Checkpoint**: `POST /api/transcribe` is callable end-to-end. `apiTranscribe()` is importable. US stories can now begin.

---

## Phase 3: User Story 1 — Record and Send Voice Message (Priority: P1) 🎯 MVP

**Goal**: User clicks mic, speaks, stops, transcript appears in chat input, user sends.

**Independent Test**: Open `/chat/herr-streng`, click mic, speak a German sentence, stop, verify transcript text appears in the textarea ready to send. Press Enter and confirm the message is sent to the agent normally.

- [X] T005 [US1] Create `src/components/chat/VoiceInputButton.vue` — Vue 3 `<script setup>` component; props: `{ disabled: boolean }`; emits: `{ 'transcript-ready': [string], 'error': [string] }`; internal `state` ref: `'idle' | 'recording' | 'transcribing'`; on click in idle state: call `navigator.mediaDevices.getUserMedia({ audio: true })`, instantiate `MediaRecorder`, collect `ondataavailable` chunks; start 60-second auto-stop `setTimeout`; on click in recording state (or auto-stop): call `mediaRecorder.stop()`, transition to `transcribing`, clear the timeout; in `onstop` handler: build `Blob` from chunks, call `apiTranscribe(blob, 'de')`, on success emit `transcript-ready(text)` and reset to `idle`, on error emit `error('Could not transcribe audio. Please try again.')` and reset to `idle`; on `getUserMedia` `NotAllowedError` emit `error('Microphone access is required. Please allow microphone access in your browser.')` and stay `idle`; template renders a single `<button>` with conditional icon slot (mic / spinner) and disabled when `state === 'transcribing' || disabled`

- [X] T006 [US1] Modify `src/components/chat/ChatInput.vue` — import `VoiceInputButton`; add `voiceError = ref('')`; add `<VoiceInputButton :disabled="disabled" @transcript-ready="text = $event; voiceError = ''" @error="voiceError = $event" />` between the textarea and the send button inside `.chat-input-wrap`

**Checkpoint**: Full record → transcribe → populate flow works. User can send the transcribed message.

---

## Phase 4: User Story 2 — Edit Transcript Before Sending (Priority: P2)

**Goal**: Transcript lands in the textarea as editable text; user can modify it before sending.

**Independent Test**: Record a sentence, stop, wait for transcript. Before pressing Enter, click into the textarea, change a word, then send. Verify the agent receives the edited version, not the original transcript.

- [X] T007 [US2] In `src/components/chat/ChatInput.vue` — add `const textareaEl = ref<HTMLTextAreaElement | null>(null)` and `ref="textareaEl"` on the `<textarea>` element; in the `@transcript-ready` handler, after setting `text`, call `nextTick(() => textareaEl.value?.focus())` so the cursor lands in the textarea ready for editing; import `nextTick` from `'vue'`

**Checkpoint**: After transcript arrives, the textarea has focus. User can immediately type to amend the text.

---

## Phase 5: User Story 3 — Visual and Error Feedback (Priority: P3)

**Goal**: Recording state pulses red + shows elapsed time; transcribing state shows spinner; errors show below input.

**Independent Test**: Click mic — button turns red and pulses; a seconds counter increments. Click stop — spinner appears, textarea disables. On success — spinner disappears, text is in textarea. Block mic permission — clear error message appears below input.

- [X] T008 [US3] Add recording visual to `src/components/chat/VoiceInputButton.vue` — add `elapsed = ref(0)` and a `setInterval` (1-second tick) started when entering `recording` state and cleared on exit; in the template show elapsed time as `${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}` next to the mic icon when recording; add CSS `@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }` and apply `.recording { animation: pulse 1s infinite; background: #fee2e2; border-color: #f87171; }` to the button when `state === 'recording'`

- [X] T009 [US3] Add transcribing spinner to `src/components/chat/VoiceInputButton.vue` — add CSS `@keyframes spin { to { transform: rotate(360deg) } }` and apply `.transcribing::after { content:''; display:inline-block; width:14px; height:14px; border:2px solid #4361ee; border-top-color:transparent; border-radius:50%; animation:spin .7s linear infinite; }` on the button when `state === 'transcribing'`; hide the mic icon text/emoji when transcribing

- [X] T010 [P] [US3] Add voice error display to `src/components/chat/ChatInput.vue` — add `<p v-if="voiceError" class="voice-error">{{ voiceError }}</p>` immediately after the `.chat-input-wrap` div; add `.voice-error { color: #dc2626; font-size: 0.8rem; margin-top: 0.25rem; margin-left: 0.25rem; }` to the scoped styles

- [X] T011 [US3] Add accessibility attributes to `src/components/chat/VoiceInputButton.vue` — bind `:aria-label` dynamically: `idle → 'Start recording'`, `recording → 'Stop recording'`, `transcribing → 'Transcribing…'`; add `aria-live="polite"` and `role="status"` to the elapsed timer `<span>` so screen readers announce it

**Checkpoint**: All visual feedback states are visible. Errors display clearly. Screen reader can follow recording state.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final wiring verification and smoke test.

- [X] T012 Verify `VoiceInputButton.vue` disabled styling — in the `<button>` template add `:class="{ disabled: disabled || state === 'transcribing' }"` and CSS `.disabled { opacity: 0.5; cursor: not-allowed; }` so the button visually reflects the disabled state when the chat is waiting for the agent reply

- [X] T013 Run the `quickstart.md` smoke test end-to-end — verify Scenarios 1–5 pass: happy path transcript, edit before send, mic permission denied, auto-stop at 60s, transcription service failure

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup)
  └─► Phase 2 (Foundational)     — T001 must exist before T002 can import config
        ├─► T002 → T003           — server route exists before being registered
        └─► T004 (parallel)       — frontend helper, independent of T002
              └─► Phase 3 (US1)   — T004 must exist before T005 calls apiTranscribe
                    └─► Phase 4 (US2)  — T006 must exist before T007 modifies it
                          └─► Phase 5 (US3)  — T006 must exist before T010 extends it
                                └─► Phase 6 (Polish)
```

### Parallel Opportunities Within Phases

- **Phase 2**: T004 runs in parallel with T002 (different files: `api.ts` vs `transcribe.ts`)
- **Phase 5**: T010 (`ChatInput.vue`) runs in parallel with T008 (`VoiceInputButton.vue` CSS)

---

## Parallel Example: Phase 2

```
Parallel launch:
  Task A: T002 — Create server/routes/transcribe.ts
  Task B: T004 — Add apiTranscribe() to src/services/api.ts

Sequential after both complete:
  Task C: T003 — Register route in server/index.ts
```

---

## Implementation Strategy

### MVP (User Story 1 only)

1. T001 → T002 → T003 + T004 (parallel) → T005 → T006
2. **Validate**: Record audio, verify transcript in textarea, send message, confirm agent replies
3. **Stop here** if the feature is usable; US2 and US3 are polish

### Full Delivery

1. Complete MVP tasks above
2. T007 (focus UX) — small, fast
3. T008 → T009 → T010 + T011 (T010 and T008 parallel, T011 after T009) — visual states
4. T012 → T013 — final checks

---

## Notes

- `Bun.spawn` command MUST use array form `['mlx_whisper', ...]` — never template string interpolation
- Temp files MUST be deleted in a `finally` block even if reading the `.txt` file fails
- `MediaRecorder` chunks accumulate via `ondataavailable`; the final `Blob` is built in `onstop`
- The 60-second `setTimeout` reference MUST be stored and `clearTimeout`-ed when the user stops manually to prevent double-stop
- `apiTranscribe` in `api.ts` should not set `Content-Type` manually — let `fetch` set it from the `FormData` boundary
