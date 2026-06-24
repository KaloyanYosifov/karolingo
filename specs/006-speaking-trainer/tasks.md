# Tasks: Read-Aloud Speaking Trainer

**Input**: Design documents from `specs/006-speaking-trainer/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/pronounce.md, quickstart.md
**Design source of truth**: `docs/specs/2026-06-24-speaking-trainer-design.md`

**Tests**: REQUIRED — the constitution mandates Test-First (TDD) and the plan specifies it. Each story phase writes tests before implementation.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 / US2 / US3 for user-story phases only

## Path Conventions

Web app, single repo: front end in `src/`, thin Bun back end in `server/`, tests in `tests/` and `src/**/__tests__`.

---

## Phase 1: Setup

- [X] T001 Add speaking type definitions to `src/types/index.ts`: `PronounceWord`, `PronounceResponse`, `WordStatus`, `ScoredWord`, `PronunciationResult`, `SpeakingItem`, `SpeakingSession`, `PronunciationMastery` (shapes per `data-model.md`)
- [X] T002 [P] Create directories `src/components/speaking/` and `tests/unit/components/speaking/`

---

## Phase 2: Foundational (BLOCKING — prerequisites for all user stories)

**Goal**: Server transcription with per-word data, the pure scorer, and shared audio capture — nothing in US1+ works without these.

### Tests (write first, confirm failing)

- [X] T003 [P] Unit test `tests/unit/server/whisper.test.ts` — `runWhisper` builds correct args with/without `wordTimestamps`, handles timeout and non-zero exit (mock `Bun.spawn`)
- [X] T004 [P] Unit test `tests/unit/server/pronounce.test.ts` — 200 with parsed `words`/`segments`; empty-`words` fallback; 400 (missing audio / unsupported mime / too large); 502 (whisper non-zero); 504 (timeout) (mock `Bun.spawn` + a sample mlx_whisper JSON fixture)
- [X] T005 [P] Unit test `tests/unit/services/pronunciation.test.ts` — perfect read (all `good`, 100), dropped word (`missed`), substituted word (`wrong`), extra spoken word (insertion surfaced), `ß`/`ss` + umlaut-digraph + punctuation/case equivalence, matched-but-low-probability → `shaky`, empty transcript (all `missed`), `quality` mapping
- [X] T006 [P] Unit test `tests/unit/composables/useAudioRecorder.spec.ts` — start/stop, 60s auto-stop, stream cleanup, mic-permission-denied path (mock `getUserMedia`/`MediaRecorder`)

### Implementation

- [X] T007 Extract Whisper subprocess logic from `server/routes/transcribe.ts` into `server/utils/whisper.ts` as `runWhisper(audioPath, { language, wordTimestamps })` (adds `--word-timestamps True --output-format json` when set; keeps timeout/exit/temp-file handling)
- [X] T008 Refactor `server/routes/transcribe.ts` to call `runWhisper(..., { wordTimestamps: false })`; response stays `{ text }` (behaviour unchanged)
- [X] T009 Implement `server/routes/pronounce.ts` (`POST /api/pronounce` per `contracts/pronounce.md`: mime allow-list, 10 MB cap, `de` default + language allow-list, defensive JSON parse → `{ text, words, segments }`) and register it in `server/index.ts` with `skipBodyLimit: true`
- [X] T010 [P] Implement `apiPronounce(blob, language?)` in `src/services/api.ts` (mirrors `apiTranscribe`, returns `PronounceResponse`)
- [X] T011 [P] Implement pure scorer `src/services/pronunciation.ts`: `normalizeToken`, `align` (Needleman–Wunsch), `scoreAttempt` returning `PronunciationResult`; export named threshold/weight constants
- [X] T012 Extract `MediaRecorder` lifecycle into `src/composables/useAudioRecorder.ts` and refactor `src/components/chat/VoiceInputButton.vue` to consume it (no behaviour change to chat)

**Checkpoint**: server + scorer + recorder unit tests green.

---

## Phase 3: User Story 1 — Read a line aloud, get per-word feedback (Priority: P1) 🎯 MVP

**Goal**: Learner reads a shown German line aloud and immediately sees per-word red/amber/green marks, the recognized transcript, and an overall score, with retry/next.

**Independent Test**: Open `/speaking`, read one line, confirm per-word feedback + transcript + score appear; retry and advance work.

### Tests (write first, confirm failing)

- [X] T013 [P] [US1] Component test `tests/unit/components/speaking/PronunciationFeedback.test.ts` — renders per-word color classes from `perWord`, shows transcript + scores, retry/next emit, intelligibility disclaimer text present (FR-016)
- [X] T014 [P] [US1] Component test `tests/unit/components/speaking/SpeakingCard.test.ts` — shadowing mode shows German target + mic; emits recorded blob
- [X] T015 [P] [US1] View test `tests/unit/views/SpeakingView.test.ts` — loads an item, record → `apiPronounce` (mocked) → `scoreAttempt` → feedback shown; retry re-records; next advances

### Implementation

- [X] T016 [US1] Create `src/stores/speaking.ts` with attempt state: `items`, `currentIndex`, current `result`, `loadItems()` drawing from the existing sentences + phrases stores, `recordResult(result)` (local for MVP — no SR yet)
- [X] T017 [P] [US1] Implement `src/components/speaking/SpeakingCard.vue` — shadowing mode, mic via `useAudioRecorder`, emits blob; reuses existing recording error/permission states
- [X] T018 [P] [US1] Implement `src/components/speaking/PronunciationFeedback.vue` — per-word highlights, transcript heard, intelligibility/clarity/overall, intelligibility disclaimer, retry/next controls
- [X] T019 [US1] Implement `src/views/SpeakingView.vue` orchestrating card → `apiPronounce` → `scoreAttempt` → `PronunciationFeedback`, with empty-content-pool guard (FR edge case)
- [X] T020 [US1] Register `/speaking` route in `src/router/index.ts`

**Checkpoint**: US1 is a shippable MVP — single-line read-aloud with feedback, fully testable on its own.

---

## Phase 4: User Story 2 — Sessions, spaced-repetition, home due count (Priority: P2)

**Goal**: Multi-item sessions with an end summary; poorly-read lines resurface sooner; Home shows due speaking items.

**Independent Test**: Complete a session of several lines → summary with average + trouble words; a poorly-read line becomes due sooner than a well-read one; Home due count reflects the session.

### Tests (write first, confirm failing)

- [X] T021 [P] [US2] Extend `tests/unit/services/spacedRepetition.test.ts` — `sm2`/`isDue` operate on the generalized SR-record interface; existing `Flashcard` behaviour unchanged
- [X] T022 [P] [US2] Unit test `tests/unit/stores/speaking.test.ts` — `selectItems` prioritizes due/low-score items; `recordResult` updates `PronunciationMastery` via `sm2` (poor score → sooner due date); persistence round-trip via `mapSetSerializer`; `dueCount` getter
- [X] T023 [P] [US2] Component test `tests/unit/components/speaking/SpeakingResults.test.ts` — average score, trouble words, items-to-revisit
- [X] T024 [P] [US2] Extend `tests/unit/views/HomeView.test.ts` — Speaking tile shows due count + start action

### Implementation

- [X] T025 [US2] Generalize `sm2()` and `isDue()` in `src/services/spacedRepetition.ts` to a minimal SR-record interface `{ interval, repetition, efactor, dueDate }` (keep `Flashcard` compatible)
- [X] T026 [US2] Extend `src/stores/speaking.ts`: `SpeakingSession` lifecycle (active/completed/abandoned), `PronunciationMastery` `Map`, `recordResult` → `sm2(record, result.quality)`, due/weak-weighted `selectItems`, `dueCount` getter, persist via `pinia-plugin-persistedstate` + `mapSetSerializer`/`reviveMapsAndSets` + best-effort `apiPersist`
- [X] T027 [P] [US2] Implement `src/components/speaking/SpeakingResults.vue` — session summary (avg score, trouble words, revisit list); mirrors `ResultsView`
- [X] T028 [US2] Wire `src/views/SpeakingView.vue` to the session flow (advance through items, show `SpeakingResults` at end)
- [X] T029 [US2] Add a Speaking tile + due count + entry point to `src/views/HomeView.vue`

**Checkpoint**: Full retention loop works end-to-end.

---

## Phase 5: User Story 3 — Model audio, recall mode, coaching tip (Priority: P3)

**Goal**: Hear a model pronunciation, practice in recall mode, and get a short tip on problem sounds.

**Independent Test**: With a German voice available, play the model; complete a recall-mode attempt; see a coaching tip naming likely problem sounds (when the setting is on).

### Tests (write first, confirm failing)

- [X] T030 [P] [US3] Unit test `tests/unit/composables/useSpeechSynthesis.spec.ts` — selects a `de-DE` voice and speaks; reports unavailable when no German voice (mock `speechSynthesis`)
- [X] T031 [P] [US3] Unit test `tests/unit/services/llm.tip.spec.ts` — `pronunciationTip` builds the prompt from target/transcript/troubleWords and returns a short note; respects the gating setting

### Implementation

- [X] T032 [P] [US3] Implement `src/composables/useSpeechSynthesis.ts` — `de-DE` voice selection, adjustable rate, feature detection
- [X] T033 [US3] Add recall mode (English prompt, German hidden until after attempt) and a feature-detected "listen" button to `src/components/speaking/SpeakingCard.vue`
- [X] T034 [US3] Implement `pronunciationTip(target, transcript, troubleWords)` in `src/services/llm.ts` (reuse `completeShort`) and add the gating setting to `src/stores/settings.ts` + `src/views/SettingsView.vue`
- [X] T035 [US3] Show the coaching tip in `src/components/speaking/PronunciationFeedback.vue` when the setting is enabled

**Checkpoint**: All enhancements work and degrade gracefully.

---

## Phase 6: Polish & Cross-Cutting

- [X] T036 [P] Add e2e `tests/e2e/speaking.spec.ts` — mock `/api/pronounce`; navigate to `/speaking`, complete an attempt, finish a session, see results, verify Home due count
- [X] T037 [P] Accessibility pass on mic + feedback (aria labels/roles, live regions) consistent with `VoiceInputButton`
- [X] T038 Run `bun lint` and `bun run type-check`; resolve all findings
- [X] T039 Run `bun test:unit:coverage`; confirm meaningful coverage of `pronunciation.ts`, `speaking.ts`, `pronounce.ts`, `whisper.ts`
- [X] T040 Security review of `/api/pronounce` per the Security Gate — mime allow-list, 10 MB cap, temp-file cleanup in `finally`, fixed subprocess args (no shell injection), validated `language`
- [X] T041 Verify the compliance matrix in `quickstart.md` — every FR-XXX and SC-XXX maps to a passing test or check

---

## Dependencies & Execution Order

- **Setup (P1)** → **Foundational (P2)** → **US1 (P3)** → **US2 (P4)** → **US3 (P5)** → **Polish (P6)**.
- Foundational blocks all stories (types, server route, scorer, recorder).
- US1 is the MVP and depends only on Foundational.
- US2 depends on US1 (extends the store + view) and on T025 (SR generalization).
- US3 depends on US1 (extends `SpeakingCard`/`PronunciationFeedback`); independent of US2.
- Within a phase, `[P]` tasks touch different files and can run together; write the phase's tests before its implementation (TDD).

## Parallel Execution Examples

- **Foundational tests**: T003, T004, T005, T006 in parallel.
- **Foundational impl**: T010, T011 in parallel (after their tests); T007→T008 sequential (same file area); T012 independent.
- **US1 tests**: T013, T014, T015 in parallel.
- **US1 impl**: T017, T018 in parallel; T016 before T019; T019 before/with T020.
- **US2 tests**: T021, T022, T023, T024 in parallel.

## Implementation Strategy

Ship **US1 as the MVP** (Phases 1–3): a complete, testable read-aloud feedback loop with no server-config risk beyond the new route. Then layer **US2** (retention loop) and **US3** (enhancements) incrementally. Each phase ends green and independently demoable.
