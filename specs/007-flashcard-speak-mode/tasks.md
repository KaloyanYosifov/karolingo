# Tasks: Flashcard Speak Mode

**Feature**: 007-flashcard-speak-mode | **Branch**: `007-flashcard-speak-mode`
**Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Design**: [docs/specs/2026-06-25-flashcard-speak-mode-design.md](../../docs/specs/2026-06-25-flashcard-speak-mode-design.md)

**Testing**: TDD is required (Constitution IV — Test-First). Test tasks precede their implementation and must fail first, then pass.

**Test paths**: unit/component specs live under `tests/unit/**` (mirroring `src/`) with `.test.ts`; E2E under `tests/e2e/`.

**Commands**: `bun run test:unit` (Vitest), `bun run test:e2e` (Playwright), `bun run lint`, `bun run type-check`.

---

## Phase 1: Setup

- [ ] T001 Confirm a green baseline before changes: run `bun run test:unit` and `bun run type-check`; note any pre-existing failures so they aren't attributed to this feature.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: Extract the shared attempt orchestration and add the route. The new view (all user stories) depends on these. `SpeakingView` behavior must not change.

- [ ] T002 [P] Write failing unit tests for the composable in `tests/unit/composables/usePronunciationAttempt.test.ts`: happy path (`score(target, blob, itemId)` sets `result` with `itemId`/`attemptedAt`, `processing` toggles), error path (rejected `apiPronounce` → `errorMsg` set, `result` null), and `reset()` clears `result`/`tip`/`errorMsg`. Mock `@/services/api` `apiPronounce`, `@/services/llm` `judgeSynonyms`/`pronunciationTip`, and the settings store.
- [ ] T003 Create `src/composables/usePronunciationAttempt.ts` by extracting the record→score→synonym→tip orchestration from `src/views/SpeakingView.vue` verbatim (state: `processing`, `errorMsg`, `result`, `tip`; methods: `score(target, blob, itemId?)`, `reset()`; keep `acceptSynonyms` 8s time-box + fallback and `maybeFetchTip` settings gating). Make T002 pass.
- [ ] T004 Refactor `src/views/SpeakingView.vue` to consume `usePronunciationAttempt`, removing the now-duplicated inline orchestration and any orphaned imports it created. No behavior change.
- [ ] T005 Run `tests/unit/views/SpeakingView.test.ts` (and `tests/unit/components/speaking/*`) and confirm they still pass unchanged (regression gate for the extraction).
- [ ] T006 Add the route in `src/router/index.ts`: `path: '/flashcards/:deckId/speak'`, `name: 'flashcard-speak'`, lazy-loaded `FlashcardSpeakView.vue`, declared after the static `/flashcards/frenzy` route and the `:deckId` review route is unaffected.

**Checkpoint**: composable exists and is unit-tested; SpeakingView green; route registered.

---

## Phase 3: User Story 1 — Speak a deck's due cards and have them auto-graded (Priority: P1) 🎯 MVP

**Goal**: A learner speaks each due card (English prompt → German answer), sees per-word feedback + score, and Next auto-grades the card into its own SM-2 schedule; the session ends with a summary.

**Independent test**: From a deck with ≥1 due card, launch Speak, speak a card, see feedback + score, tap Next, confirm the card's schedule advanced and the session moved on; finish to see the summary.

### Tests (write first, must fail)

- [ ] T007 [P] [US1] Write failing component tests in `tests/unit/views/FlashcardSpeakView.test.ts` covering contract IDs: C1 queue built from `getDueCards` sorted most-overdue→lowest-efactor and first card shown in recall (German hidden); C2 record triggers `usePronunciationAttempt.score(card.front, blob, card.id)` and mic is `busy` while processing; C3 `result` set → `PronunciationFeedback` rendered with German revealed; C4 **Next** calls `flashcardStore.reviewCard(card.id, result.quality)` exactly once and advances; C5 **Try again** does NOT call `reviewCard` and re-shows the card; C6 last card + Next → `SpeakingResults` with accumulated results; C7 deck with 0 due cards → empty screen and `reviewCard` never called; C9 phrase card with multi-line `back` shows first line only. Mock the composable and `flashcardStore`.
- [ ] T008 [P] [US1] Extend `tests/unit/components/flashcards/DeckList.test.ts` for the Speak entry: D1 enabled when due>0, D2 disabled when due==0, D3 click pushes route `flashcard-speak` with the deck id.

### Implementation

- [ ] T009 [US1] Create `src/views/FlashcardSpeakView.vue`: read `deckId` param; on mount build the queue (`getDueCards` sorted overdue-desc then efactor-asc); render `SpeakingCard` `mode="recall"` with `{ id: card.id, german: card.front, english: cardPrompt(card) }`; on `record` call `score(card.front, blob, card.id)`; while `result` set render `PronunciationFeedback` (tip from composable); **Next** → `reviewCard(card.id, result.quality)` + push result + advance; **Try again** → `reset()` (no write); end → `SpeakingResults`; empty queue → empty state; exit → `/flashcards`. Include a `cardPrompt(card)` helper returning the first non-empty trimmed line of `card.back`. Mirror `FlashcardReviewView`'s header/progress/exit shell.
- [ ] T010 [US1] Add a **Speak** button + handler to `src/components/flashcards/DeckList.vue` next to the Frenzy button, disabled when `dueCounts.get(deck.id) === 0`, pushing `{ name: 'flashcard-speak', params: { deckId } }` (mirror `startFrenzy`, `@click.stop`).
- [ ] T011 [US1] Run `bun run test:unit` and make T007 + T008 pass; fix the view/DeckList until green.

**Checkpoint**: MVP usable — a deck can be reviewed by speaking, with auto-grading and a summary.

---

## Phase 4: User Story 2 — Valid synonyms accepted, not penalized (Priority: P2)

**Goal**: A correct German alternative the learner says is treated as an accepted variant, not wrong, and the grade reflects acceptance; assistance never stalls feedback.

**Independent test**: Speak a valid synonym for a card's answer → the differing word is marked variant and the score/grade reflect acceptance; simulate a slow judge → feedback still appears via fallback.

### Tests (write first, must fail)

- [ ] T012 [P] [US2] Add failing tests to `tests/unit/composables/usePronunciationAttempt.test.ts`: when `scoreAttempt` yields a `wrong` substitution and `judgeSynonyms` accepts it, `result.perWord` upgrades that word to `variant` and `overall`/`quality` are recomputed (via `applySynonyms`); when `judgeSynonyms` exceeds the 8s box, the fallback yields no upgrades and `result` is still set (no throw).
- [ ] T013 [P] [US2] Add an assertion to `tests/unit/views/FlashcardSpeakView.test.ts` that a result containing a `variant` word renders through `PronunciationFeedback` (variant not shown as wrong).

### Implementation

- [ ] T014 [US2] Verify the extracted composable's `acceptSynonyms` path satisfies T012 (it should, being extracted verbatim); adjust the composable only if a test reveals a gap. Make T012 + T013 pass.

**Checkpoint**: synonyms accepted and fairly graded; feedback resilient to slow assistance.

---

## Phase 5: User Story 3 — Short coaching tip (Priority: P3)

**Goal**: After an attempt with trouble words, a short coaching tip appears when tips are enabled, and not when disabled. (Retry-without-write is delivered and tested in US1/C5.)

**Independent test**: Speak a card poorly with tips enabled → a short tip shows; disable tips → no tip shows.

### Tests (write first, must fail)

- [ ] T015 [P] [US3] Add failing tests to `tests/unit/composables/usePronunciationAttempt.test.ts`: `tip` is fetched (via `pronunciationTip`) only when `settings.pronunciationTipsEnabled` is true AND `result.troubleWords.length > 0`; it stays `''` when tips are disabled or there are no trouble words; a stale result (after `reset`/advance) does not overwrite the current `tip`.
- [ ] T016 [P] [US3] Add an assertion to `tests/unit/views/FlashcardSpeakView.test.ts` that a non-empty `tip` from the composable is passed to and rendered by `PronunciationFeedback`.

### Implementation

- [ ] T017 [US3] Verify the composable's `maybeFetchTip` gating satisfies T015 and the view forwards `tip` to `PronunciationFeedback`; adjust only if a test reveals a gap. Make T015 + T016 pass.

**Checkpoint**: coaching tip gated correctly and surfaced in Speak mode.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T018 [P] Extend `tests/e2e/flashcards.spec.ts` with the speak flow: mock `POST /api/pronounce`, open a deck's Speak mode, record an attempt, assert per-word feedback + score appear, Next advances and the deck's due badge drops, finish the queue → results summary (SC-001, SC-002).
- [ ] T019 [P] Run `bun run lint` and `bun run type-check`; resolve any findings in new/changed files only (Constitution III/Implementation Gate).
- [ ] T020 Full regression: run `bun run test:unit` (whole suite) and `bun run test:e2e`; confirm existing review, Frenzy, and speaking-trainer specs are unaffected (FR-013, SC-005).
- [ ] T021 Compliance pass: walk the FR/SC → evidence matrix in `quickstart.md`, confirm each row maps to a passing test/check; run the manual smoke from `quickstart.md`.

---

## Dependencies & Execution Order

- **Phase 1 (T001)** → **Phase 2 (T002–T006)** must complete before any user story (the view depends on the composable + route).
- **Phase 3 / US1 (T007–T011)** → MVP. Independently testable and deliverable.
- **Phase 4 / US2 (T012–T014)** depends only on the composable (T003) and the view (T009); independent of US3.
- **Phase 5 / US3 (T015–T017)** depends only on the composable (T003) and the view (T009); independent of US2.
- **Phase 6 (T018–T021)** after the user stories targeted for the release are done.
- TDD within each phase: the test task(s) precede and gate their implementation task(s).

## Parallel Execution Examples

- Phase 2: T002 (composable tests) can be written in parallel with drafting T006 (route) since they touch different files; T003/T004 are sequential (same extraction).
- Phase 3: T007 (view tests) and T008 (DeckList tests) are `[P]` — different files.
- US2 and US3 phases can proceed in parallel after US1, since each adds tests to existing files for independent behaviors (coordinate edits to the shared `usePronunciationAttempt.test.ts` to avoid conflicts).
- Phase 6: T018 (E2E) and T019 (lint/type-check) are `[P]`.

## Implementation Strategy

- **MVP = Phase 1 + 2 + US1.** Ships a working speak-to-review loop with auto-grading.
- Layer **US2** (fair synonym grading) then **US3** (coaching tip) incrementally; both are low-risk because the behavior already exists in the extracted composable and these phases mainly add tests + view wiring.
- Close with E2E, lint/types, full regression, and the compliance/smoke pass.
