# Tasks: Interactive AI Corrections

**Input**: Design documents from `specs/002-interactive-ai-corrections/`

**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/correction-payload.md ✓

**Tests**: Included (required by constitution principle IV: Test-First NON-NEGOTIABLE)

**Organization**: Grouped by user story to enable independent, incremental delivery. The constitution mandates TDD — write tests first, confirm they fail, then implement.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1–US4)

---

## Phase 1: Setup (Minimal — Existing Project)

**Purpose**: Create new directory structure for corrections components.

- [x] T001 Create `src/components/corrections/` directory by adding a `.gitkeep` placeholder (no source files yet)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types and the LLM corrections service function. Everything else depends on these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T002 Add `CorrectionCategory`, `CorrectionError`, `CorrectionPayload`, and `MessageWithCorrections` types to `src/types/index.ts` (extends existing `Message` interface with optional `corrections` and `correctionsStatus` fields)
- [x] T003 [P] Write failing unit tests for `analyzeCorrections()` covering: valid JSON response, JSON parse failure → null, retry on failure, empty errors array, and offset validation — in `tests/unit/services/llm.corrections.spec.ts`
- [x] T004 Implement `analyzeCorrections(userText, context?)` in `src/services/llm.ts` using the strict JSON system prompt from `contracts/correction-payload.md`, `temperature: 0.0`, `maxTokens: 512`, non-streaming, single retry on parse failure (depends on T002, T003 failing)
- [x] T005 Write failing unit tests for `useCorrections` composable covering: session log accumulation, log cap at 200 entries, `getErrorsByCategory()` grouping — in `tests/unit/composables/useCorrections.spec.ts`
- [x] T006 Create `src/composables/useCorrections.ts` with: `sessionErrorLog` ref (capped at 200 `SessionErrorEntry` items), `addCorrections(messageTimestamp, payload)`, `getErrorsByCategory()`, `clearSession()` (depends on T002, T005 failing)

**Checkpoint**: Foundation ready — `analyzeCorrections` callable, types defined, composable wired. User story work can now begin.

---

## Phase 3: User Story 1 — Inline Error Highlighting (Priority: P1) 🎯 MVP

**Goal**: Learner sends a German message; after the conversational reply streams in, the sent message re-renders with highlighted spans on each error. Hovering/tapping a span shows original, corrected form, and explanation.

**Independent Test**: Send *"Ich habe ein Hunger"* in chat. The word `ein Hunger` must be underlined/highlighted in the sent bubble. Hovering shows *"einen Hunger"* with a rule explanation. Send a correct sentence — a "✓ No errors" badge appears.

### Tests

- [x] T007 [P] [US1] Write failing unit tests for `ErrorHighlight.vue` covering: renders highlighted span with correct text, shows tooltip on hover, uses `indexOf` fallback when offset is wrong, renders nothing when error offsets are invalid — in `tests/unit/components/ErrorHighlight.spec.ts`
- [x] T008 [P] [US1] Write failing unit tests for `CorrectionTooltip.vue` covering: displays original, corrected, explanation, and category — in `tests/unit/components/CorrectionTooltip.spec.ts`
- [x] T009 [P] [US1] Write failing unit tests for `NoErrorsBadge.vue` covering: renders badge when `hasErrors` is false — in `tests/unit/components/NoErrorsBadge.spec.ts`
- [x] T010 [P] [US1] Write failing integration test for parallel corrections + streaming flow in `tests/integration/corrections/chatCorrectionsFlow.spec.ts`: mock `analyzeCorrections` to resolve after streaming completes; assert message bubble updates with highlights reactively

### Implementation

- [x] T011 [P] [US1] Create `src/components/corrections/ErrorHighlight.vue`: renders message text as segments split by `CorrectionError` spans; wraps each error in a `<span>` with `CorrectionTooltip`; uses `indexOf` fallback when `content.slice(startIndex, endIndex) !== error.original` (depends on T002, T007 failing)
- [x] T012 [P] [US1] Create `src/components/corrections/CorrectionTooltip.vue`: tooltip popup showing `original`, `corrected`, `explanation`, `category` badge (depends on T002, T008 failing)
- [x] T013 [P] [US1] Create `src/components/common/NoErrorsBadge.vue`: small "✓ No errors" indicator shown when `corrections.hasErrors === false` (depends on T002, T009 failing)
- [x] T014 [US1] Modify `src/stores/chat.ts` `sendMessage()` to fire `analyzeCorrections(userContent)` in parallel with the streaming reply using `Promise.allSettled`; attach resolved `CorrectionPayload` to the user message and update `correctionsStatus`; call `useCorrections().addCorrections(...)` on success; call `addMistake()` for each `CorrectionError` to feed the flashcard pipeline (depends on T004, T006, T011)
- [x] T015 [US1] Modify `src/components/chat/ChatMessage.vue` to render `ErrorHighlight` (when `message.corrections?.hasErrors`) or `NoErrorsBadge` (when `corrections.hasErrors === false`) or a subtle loading dot (when `correctionsStatus === 'pending'`) — falls back to plain text when `correctionsStatus === 'failed'` (depends on T011, T012, T013)
- [x] T016 [US1] Modify `src/components/chat/ChatInput.vue` to set `correctionsStatus: 'pending'` on the outgoing message immediately on send (depends on T014)

**Checkpoint**: US1 fully functional. Inline highlights appear after each message with errors. "✓ No errors" badge appears for clean messages.

---

## Phase 4: User Story 2 — Conversational Explanation + Exercise Chat Panel (Priority: P2)

**Goal**: Learner can click an error highlight to pre-fill a follow-up question about that specific error. After failing an exercise, a chat panel appears below the result with exercise context pre-loaded.

**Independent Test**: (a) Click a highlight → chat input is pre-filled with *"Warum ist '[original]' falsch?"* and sends on confirm. (b) Fail a sentence-builder exercise → a "Chat with AI" section appears below the result; send a question and receive a contextual explanation.

### Tests

- [x] T017 [P] [US2] Write failing unit tests for `ExerciseChatPanel.vue` covering: mounts with injected system message containing exercise prompt/correct/user answer, renders chat input, streams response on send — in `tests/unit/components/ExerciseChatPanel.spec.ts`
- [x] T018 [P] [US2] Write failing e2e test snippet for exercise chat panel: fail a sentence-builder exercise, assert "Chat with AI" panel is visible, send a message, assert AI response references the exercise — in `tests/e2e/corrections.spec.ts`

### Implementation

- [x] T019 [US2] Add "Ask why?" quick-action to `src/components/corrections/CorrectionTooltip.vue`: a button that emits an `ask-why` event carrying the `CorrectionError`; parent `ChatMessage.vue` handles the event by pre-filling the chat input with `"Warum ist '[original]' falsch?"` (depends on T012, T015)
- [x] T020 [US2] Create `src/components/corrections/ExerciseChatPanel.vue`: accepts `exercisePrompt`, `correctAnswer`, `userAnswer` props; on mount initialises a local `messages` ref with one system message containing exercise context; renders a mini chat UI using `chatCompletion` streaming directly (no store involvement); no persistence (depends on T004)
- [x] T021 [US2] Modify `src/views/ResultsView.vue` to conditionally mount `ExerciseChatPanel` when a `SessionResult` with `correct === false` is present; pass the exercise prompt, correct answer, and user answer as props (depends on T020)

**Checkpoint**: US2 functional. Learner can dig into any correction via one click, and can converse with the AI about failed exercises.

---

## Phase 5: User Story 3 — One-Click Correction Application (Priority: P3)

**Goal**: Learner clicks "Apply correction" on a single error (or "Apply all") and a new clearly labelled "✓ Corrected" message bubble is inserted into the chat thread with the corrected full sentence.

**Independent Test**: Send *"Ich habe ein Hunger"*, click "Apply correction" on the highlight → a new bubble labelled "✓ Corrected" appears containing *"Ich habe einen Hunger"*.

### Tests

- [x] T022 [P] [US3] Write failing unit tests for `applyCorrection` and `applyAllCorrections` in `useCorrections` composable: given a message content and array of `CorrectionError`, assert the returned corrected string is correct for single and multi-error cases — in `tests/unit/composables/useCorrections.spec.ts` (extend existing file)

### Implementation

- [x] T023 [US3] Add `applyCorrection(messageContent, errors, targetIndex)` and `applyAllCorrections(messageContent, errors)` to `src/composables/useCorrections.ts`: rebuilds the full message string with one or all corrections applied by replacing spans from right-to-left (to preserve offset validity) (depends on T006, T022 failing)
- [x] T024 [US3] Add "Apply correction" and "Apply all corrections" action buttons to `src/components/corrections/CorrectionTooltip.vue`; buttons emit `apply-one` and `apply-all` events (depends on T012, T023)
- [x] T025 [US3] Handle `apply-one` and `apply-all` events in `src/components/chat/ChatMessage.vue`; call `applyCorrection`/`applyAllCorrections` from composable and dispatch an `insert-corrected` event to the chat store (depends on T015, T023)
- [x] T026 [US3] Add `insertCorrectedMessage(agentId, correctedContent)` to `src/stores/chat.ts`: inserts a `MessageWithCorrections` with `role: 'user'` and `content` prefixed with a `[Corrected]` marker into the agent's conversation history (depends on T014, T025)

**Checkpoint**: US3 functional. One-click correction application works for single and all-errors cases.

---

## Phase 6: User Story 4 — Error Summary & Learning Recap (Priority: P4)

**Goal**: A session error summary panel, accessible from the chat view, groups all errors by category with counts and examples.

**Independent Test**: After sending several erroneous messages, open the summary panel. Errors are grouped under category headings (Grammar, Vocabulary, etc.) with counts. An empty state shows "No errors recorded yet."

### Tests

- [x] T027 [P] [US4] Write failing unit tests for `CorrectionSummary.vue` covering: renders grouped errors by category with counts, renders empty state when no errors — in `tests/unit/components/CorrectionSummary.spec.ts`

### Implementation

- [x] T028 [US4] Create `src/components/corrections/CorrectionSummary.vue`: reads `getErrorsByCategory()` from `useCorrections`; renders one section per non-empty category (Grammar → Vocabulary → Word-order → Spelling) with count and up to 3 example pairs; renders "No errors recorded yet" empty state (depends on T006, T027 failing)
- [x] T029 [US4] Add a "Correction Summary" toggle button and sliding panel to `src/views/ChatView.vue` that mounts/unmounts `CorrectionSummary` (depends on T028)

**Checkpoint**: US4 functional. Learner can review all session errors grouped by type.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Hardening, integration of flashcard pipeline, and full e2e validation.

- [x] T030 [P] Add XSS guard in `src/components/corrections/ErrorHighlight.vue`: assert that `error.original`, `error.corrected`, and `error.explanation` are plain strings before rendering (Vue template binding already escapes, but add explicit `typeof === 'string'` checks before the component accepts props)
- [x] T031 [P] Add `overallFeedback` display to `src/components/corrections/CorrectionTooltip.vue` or as a banner below the message bubble when `hasErrors === false` (shows the encouraging one-liner from the payload)
- [x] T032 Complete e2e tests in `tests/e2e/corrections.spec.ts` covering all 6 quickstart scenarios (inline highlight, no-errors badge, summary panel, apply correction, exercise chat panel, graceful degradation)
- [x] T033 Run quickstart.md end-to-end manually and confirm all 6 scenarios pass
- [x] T034 [P] Verify no regression in existing chat behaviour: run existing Vitest and Playwright suites with `bun run test` and `bun run test:e2e`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — **BLOCKS all user stories**
- **US1 (Phase 3)**: Depends on Phase 2 completion — first MVP increment
- **US2 (Phase 4)**: Depends on Phase 2 + US1 highlights (T011, T015) for the "Ask why" action
- **US3 (Phase 5)**: Depends on US1 (T006 composable, T012 tooltip, T015 message component)
- **US4 (Phase 6)**: Depends on Phase 2 (T006 composable) — can be built in parallel with US2/US3
- **Polish (Phase 7)**: Depends on all desired user stories being complete

### Within Each User Story

- Tests MUST be written first and confirmed failing before implementation begins
- Types/composables before components
- Components before store modifications
- Store modifications before view integration

### Parallel Opportunities Per Phase

**Phase 2 (after T002 types are done)**:
```
T003 (write LLM service tests)     ← parallel
T005 (write composable tests)      ← parallel
```

**Phase 3 (after T006 composable is done)**:
```
T007 (ErrorHighlight test)         ← parallel
T008 (CorrectionTooltip test)      ← parallel
T009 (NoErrorsBadge test)          ← parallel
T010 (integration test)            ← parallel
T011 (ErrorHighlight impl)         ← parallel
T012 (CorrectionTooltip impl)      ← parallel
T013 (NoErrorsBadge impl)          ← parallel
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup (T001) — 2 min
2. Phase 2: Foundational (T002–T006) — types + LLM service + composable
3. Phase 3: US1 (T007–T016) — inline highlights, no-errors badge, parallel store call
4. **STOP and VALIDATE**: Run quickstart scenarios 1 and 2
5. Ship US1 as the feature MVP

### Incremental Delivery

1. Foundation (Phase 2) → US1 (Phase 3) → **Demo: highlights working**
2. US2 (Phase 4) → **Demo: "ask why" and exercise panel working**
3. US3 (Phase 5) → **Demo: one-click apply working**
4. US4 (Phase 6) → **Demo: summary panel working**
5. Polish (Phase 7) → full e2e clean

---

## Summary

| Phase | Tasks | Notes |
|-------|-------|-------|
| Setup | T001 | 1 task |
| Foundational | T002–T006 | 5 tasks — blocks everything |
| US1 (P1) MVP | T007–T016 | 10 tasks — inline highlights |
| US2 (P2) | T017–T021 | 5 tasks — explanations + exercise panel |
| US3 (P3) | T022–T026 | 5 tasks — apply corrections |
| US4 (P4) | T027–T029 | 3 tasks — summary panel |
| Polish | T030–T034 | 5 tasks — hardening + e2e |
| **Total** | **T001–T034** | **34 tasks** |

- **Parallel opportunities**: 15 tasks marked [P]
- **MVP scope**: Phases 1–3 (T001–T016, 16 tasks)
- **Suggested start**: T001 → T002 → T003+T005 in parallel → T004 → T006 → T007-T013 in parallel → T014 → T015 → T016
