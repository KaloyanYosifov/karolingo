# Tasks: Flashcard Frenzy

**Input**: Design documents from `specs/005-flashcard-frenzy/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Included per constitution principle IV (Test-First, NON-NEGOTIABLE). TDD workflow: write tests first, verify they fail, then implement.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup

**Purpose**: Add frenzy types, route, and empty module scaffolds so all subsequent phases can reference concrete files.

- [x] T001 Add FrenzySession, FrenzyCardResult, FrenzySettings, and CardSelectionOptions types to src/types/index.ts per data-model.md
- [x] T002 Create frenzy engine module scaffold with exported function stubs (selectCardsForFrenzy, generateDistractors, calculatePoints, getComboMultiplier, deriveQuality, checkFrenzyAnswer) in src/services/frenzyEngine.ts per contracts/frenzy-engine.md
- [x] T003 Create frenzy Pinia store scaffold with state, empty actions (startSession, answerCard, expireCard, endSession, resumeSession, updateSettings, clearHistory), and getters in src/stores/frenzy.ts per contracts/frenzy-store.md
- [x] T004 Add frenzy route ({ path: '/flashcards/frenzy', name: 'flashcard-frenzy' }) to src/router/index.ts per contracts/routes.md
- [x] T005 [P] Create empty FlashcardFrenzyView.vue in src/views/ with route-level component shell
- [x] T006 [P] Create empty FrenzyCard.vue in src/components/flashcards/ with props placeholder
- [x] T007 [P] Create empty FrenzyProgress.vue in src/components/flashcards/ with props placeholder
- [x] T008 [P] Create empty FrenzyResults.vue in src/components/flashcards/ with props placeholder

**Checkpoint**: All files exist, app compiles, frenzy route navigable (shows empty view).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement the frenzy engine service — all user stories depend on card selection, scoring, and answer checking.

### Tests for Foundational

> **Write these tests FIRST, ensure they FAIL before implementation**

- [x] T009 [P] Write unit tests for selectCardsForFrenzy (overdue-first sorting, efactor tiebreaker, maxCards cap, fill with non-due, empty deck) in src/services/__tests__/frenzyEngine.spec.ts
- [x] T010 [P] Write unit tests for generateDistractors (returns correct count, never includes correct answer, prefers same source type, handles pool smaller than count) in src/services/__tests__/frenzyEngine.spec.ts
- [x] T011 [P] Write unit tests for calculatePoints (correct with time bonus, correct without, incorrect returns 0, combo multiplier applied) in src/services/__tests__/frenzyEngine.spec.ts
- [x] T012 [P] Write unit tests for getComboMultiplier (streak 0-2 returns 1, 3-4 returns 2, 5-9 returns 3, 10+ returns 4) in src/services/__tests__/frenzyEngine.spec.ts
- [x] T013 [P] Write unit tests for deriveQuality (fast correct=5, normal correct=4, slow correct=3, incorrect=0, timed out=0) in src/services/__tests__/frenzyEngine.spec.ts
- [x] T014 [P] Write unit tests for checkFrenzyAnswer (case insensitive, trimmed, punctuation stripped, exact match required) in src/services/__tests__/frenzyEngine.spec.ts

### Implementation for Foundational

- [x] T015 Implement selectCardsForFrenzy in src/services/frenzyEngine.ts — filter cards by deckIds, partition due/non-due via isDue(), sort due by overdue desc then efactor asc, fill with non-due, cap at maxCards
- [x] T016 Implement generateDistractors in src/services/frenzyEngine.ts — filter pool excluding correct card, prefer same sourceType, sort by word-length similarity, shuffle and take count, return back text strings
- [x] T017 [P] Implement calculatePoints and getComboMultiplier in src/services/frenzyEngine.ts per scoring contract
- [x] T018 [P] Implement deriveQuality in src/services/frenzyEngine.ts — map isCorrect + responseTimeMs to SM-2 quality (0, 3, 4, 5) using timer percentage thresholds
- [x] T019 [P] Implement checkFrenzyAnswer in src/services/frenzyEngine.ts — normalize both strings (trim, lowercase, strip punctuation), compare

**Checkpoint**: All T009-T014 tests pass. Frenzy engine is fully functional and tested. No UI yet.

---

## Phase 3: User Story 1 — Launch and Play a Frenzy Session (Priority: P1) MVP

**Goal**: A learner can start a frenzy session from a deck, answer timed cards one at a time with immediate feedback, and see a results summary at the end.

**Independent Test**: Navigate to flashcards, tap Frenzy on a deck with due cards, complete the session answering cards, verify feedback appears after each card, verify results screen shows accuracy and cards reviewed.

### Tests for User Story 1

> **Write these tests FIRST, ensure they FAIL before implementation**

- [x] T020 [P] [US1] Write unit tests for frenzy store startSession action (creates session with correct cardOrder from engine, sets status active, abandons previous session) in src/stores/__tests__/frenzy.spec.ts
- [x] T021 [P] [US1] Write unit tests for frenzy store answerCard action (marks correct/incorrect, updates score/streak, advances currentIndex, calls flashcard store reviewCard with derived quality) in src/stores/__tests__/frenzy.spec.ts
- [x] T022 [P] [US1] Write unit tests for frenzy store endSession action (sets status completed when all cards done, sets abandoned when ending early, records completedAt) in src/stores/__tests__/frenzy.spec.ts
- [x] T023 [P] [US1] Write unit tests for frenzy store getters (currentCard, progress, isSessionActive, sessionSummary) in src/stores/__tests__/frenzy.spec.ts

### Implementation for User Story 1

- [x] T024 [US1] Implement startSession action in src/stores/frenzy.ts — call selectCardsForFrenzy with deckIds from flashcard store cards, build FrenzySession object, set as activeSession
- [x] T025 [US1] Implement answerCard action in src/stores/frenzy.ts — call checkFrenzyAnswer, compute points via calculatePoints, update streak/comboMultiplier via getComboMultiplier, push FrenzyCardResult, call flashcardStore.reviewCard with deriveQuality result, advance currentIndex, auto-complete session if last card
- [x] T026 [US1] Implement expireCard action in src/stores/frenzy.ts — create FrenzyCardResult with timedOut=true, isCorrect=false, quality=0, reset streak, advance currentIndex
- [x] T027 [US1] Implement endSession action in src/stores/frenzy.ts — set status to completed or abandoned, set completedAt, push to sessionHistory
- [x] T028 [US1] Implement getters (currentCard, progress, isSessionActive, sessionSummary) in src/stores/frenzy.ts per store contract
- [x] T029 [US1] Implement FrenzyCard.vue in src/components/flashcards/ — display card front (German text), countdown timer bar (CSS animation with linear transition over timerDuration seconds), answer input area, emit 'answer' event with user response, emit 'timeout' when setTimeout fires
- [x] T030 [US1] Implement FrenzyProgress.vue in src/components/flashcards/ — progress bar showing currentIndex/total, streak counter display, score display, combo multiplier badge (show Nx when > 1)
- [x] T031 [US1] Implement FlashcardFrenzyView.vue in src/views/ — orchestrate session: read deckIds from route query, call store.startSession on mount, render FrenzyCard for current card, render FrenzyProgress, show correct/incorrect feedback overlay (green/red flash) for 1 second after each answer, transition to results when session completes, show "End Session" button
- [x] T032 [US1] Add "Frenzy" button to each deck card in src/components/flashcards/DeckList.vue — router-link to /flashcards/frenzy?deckIds={deckId}, disabled when getDueCards(deckId).length === 0, styled as secondary action button

**Checkpoint**: User Story 1 fully functional — can start frenzy from a deck, play through timed cards, see feedback, and view results. Run `bun run test:unit` — all tests pass.

---

## Phase 4: User Story 2 — Spaced Repetition Weighting (Priority: P1)

**Goal**: Cards are selected and prioritized using SM-2 data so overdue and struggling cards appear first, and reviewing a card correctly pushes it further out.

**Independent Test**: Create cards with different SM-2 states (overdue, due today, not due, low efactor). Start frenzy. Verify overdue cards appear first. Answer one wrong, start new session, verify it appears with higher priority.

**Note**: Most of US2's logic is already implemented in Phase 2 (selectCardsForFrenzy) and Phase 3 (answerCard calling reviewCard). This phase adds the adaptive answer mode and verifies end-to-end weighting behavior.

### Tests for User Story 2

- [x] T033 [P] [US2] Write unit test verifying selectCardsForFrenzy sorts cards: most overdue first, then lowest efactor, in src/services/__tests__/frenzyEngine.spec.ts
- [x] T034 [P] [US2] Write unit test verifying answerCard with incorrect answer results in SM-2 quality 0 (interval resets to 1 day) in src/stores/__tests__/frenzy.spec.ts
- [x] T035 [P] [US2] Write unit test verifying answerCard with fast correct answer results in SM-2 quality 5 (interval extends significantly) in src/stores/__tests__/frenzy.spec.ts

### Implementation for User Story 2

- [x] T036 [US2] Implement adaptive answer mode in FrenzyCard.vue in src/components/flashcards/ — if settings.answerMode is 'auto', show multiple-choice (4 options) when card.efactor < 2.0 or card.repetition < 3, show typed input otherwise. Call generateDistractors from frenzyEngine for multiple-choice options
- [x] T037 [US2] Add multiple-choice UI to FrenzyCard.vue in src/components/flashcards/ — render 4 option buttons (1 correct + 3 distractors), shuffle order, emit selected answer on tap, highlight correct answer green and wrong answer red after selection

**Checkpoint**: Spaced repetition weighting verified end-to-end. Adaptive answer mode switches between recognition and recall based on card mastery.

---

## Phase 5: User Story 3 — Streaks, Combos, and Session Scoring (Priority: P2)

**Goal**: Consecutive correct answers build a streak with visible combo multiplier. Points accumulate with bonuses. Results screen shows total score, best streak, accuracy.

**Independent Test**: Play a frenzy session, get 5 correct in a row, verify combo shows 3x and score reflects multiplied points. Get one wrong, verify streak resets. Check results screen for best streak and total score.

**Note**: Scoring logic is implemented in Phase 2 (calculatePoints, getComboMultiplier). Streak tracking is in Phase 3 (answerCard). This phase adds the visual polish — animations, combo popups, and enhanced results display.

### Implementation for User Story 3

- [x] T038 [US3] Add combo multiplier animation to FrenzyProgress.vue in src/components/flashcards/ — when comboMultiplier changes, animate the badge with a scale-up pulse (CSS keyframe), show "2x!", "3x!", "4x!" text overlay that fades out
- [x] T039 [US3] Add streak milestone feedback to FlashcardFrenzyView.vue in src/views/ — at streak 3, 5, 10 show a brief celebratory overlay ("On Fire!", "Unstoppable!", "Legendary!") with fade animation
- [x] T040 [US3] Implement FrenzyResults.vue in src/components/flashcards/ — display session summary: total score (animated count-up), accuracy percentage (circular progress), best streak with flame icon, cards reviewed count, time elapsed, per-card breakdown list showing correct/incorrect status

**Checkpoint**: Scoring feels game-like with visual feedback. Results screen is informative and satisfying.

---

## Phase 6: User Story 4 — Review Incorrect Cards at Session End (Priority: P2)

**Goal**: After a frenzy session, the learner can review cards they got wrong with the correct answer and example sentences.

**Independent Test**: Complete a frenzy with at least 2 wrong answers. Tap "Review Mistakes" on results screen. Verify each wrong card shows the correct answer.

### Implementation for User Story 4

- [x] T041 [US4] Add incorrectCards getter to frenzy store in src/stores/frenzy.ts — filter results where isCorrect===false, return with full card data (front, back) from flashcard store
- [x] T042 [US4] Add mistake review mode to FrenzyResults.vue in src/components/flashcards/ — "Review Mistakes" button (shown only when incorrectCards.length > 0), toggles to a card-by-card review list showing: card front, correct answer, example sentence from Flashcard sourceId if available, "Got it" button to dismiss card from review list
- [x] T043 [US4] Style mistake review cards in FrenzyResults.vue in src/components/flashcards/ — red left border for incorrect indicator, flip-reveal animation showing front then back, mobile-responsive card layout

**Checkpoint**: Learner can review mistakes after a session. Cards show correct answers clearly.

---

## Phase 7: User Story 5 — Multi-Deck Frenzy (Priority: P3)

**Goal**: Learner can select multiple decks and play a combined frenzy session. Results are grouped by source deck.

**Independent Test**: Select 2+ decks, start frenzy, verify cards from both decks appear. Check results screen groups cards by deck.

### Implementation for User Story 5

- [x] T044 [US5] Add deck selector UI to FlashcardFrenzyView.vue in src/views/ — when route has no deckIds query param, show a deck selection screen with checkboxes for each deck (pre-checked if deck has due cards), due count badge per deck, "Start Frenzy" button enabled when at least 1 deck selected
- [x] T045 [US5] Add "Frenzy All" button to FlashcardsView.vue in src/views/ — positioned above deck list, navigates to /flashcards/frenzy (no deckIds param, triggers deck selector), disabled when total due cards across all decks is 0
- [x] T046 [US5] Add deck grouping to FrenzyResults.vue in src/components/flashcards/ — when session has multiple deckIds, group results by deck name using card.deckId lookup, show per-deck accuracy and card count under a collapsible deck header

**Checkpoint**: Multi-deck frenzy works end-to-end. Results show per-deck breakdown.

---

## Phase 8: User Story 6 — Session Persistence and Resume (Priority: P2)

**Goal**: If the learner leaves mid-session, they can resume where they left off when they return.

**Independent Test**: Start a frenzy, answer 3 cards, navigate away. Return to the frenzy route. Verify a resume prompt appears and the session continues from card 4.

### Implementation for User Story 6

- [x] T047 [US6] Add persistence config to frenzy store in src/stores/frenzy.ts — configure Pinia persist plugin with paths ['activeSession', 'settings', 'sessionHistory'] and mapSetSerializer
- [x] T048 [US6] Implement resumeSession action in src/stores/frenzy.ts — check if activeSession exists and status is 'active', return it if so, return null otherwise
- [x] T049 [US6] Add session resume prompt to FlashcardFrenzyView.vue in src/views/ — on mount, call resumeSession(), if returns a session show a modal: "Resume session? (X/Y cards done)" with "Resume" and "Start New" buttons. Resume continues from currentIndex. Start New calls endSession (abandon) then startSession

**Checkpoint**: Session persists across page refreshes and navigation. Resume flow works.

---

## Phase 9: Frenzy Settings (Priority: P2)

**Goal**: Learner can configure timer duration, answer mode, and session size before starting a frenzy.

**Independent Test**: Open settings, change timer to 5 seconds, start a frenzy. Verify timer counts down from 5. Change session size to 5, start frenzy, verify only 5 cards are shown.

### Implementation for Frenzy Settings

- [x] T050 Implement updateSettings action in src/stores/frenzy.ts — validate timerDuration (3-30), sessionSize (1-50), merge partial into settings state
- [x] T051 Add settings panel to FlashcardFrenzyView.vue in src/views/ — gear icon button on deck selector/pre-session screen, expandable panel with: timer duration slider (3-30s), answer mode dropdown (Auto/Recognition/Recall), session size input (1-50), settings auto-save via store.updateSettings on change

**Checkpoint**: Settings persist and apply to frenzy sessions correctly.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Final polish, edge cases, accessibility, and validation.

- [x] T052 [P] Handle edge case: deck with 0 due cards in FlashcardFrenzyView.vue in src/views/ — show "All caught up! No cards due for review." message with suggestion to come back later or practice non-due cards
- [x] T053 [P] Handle edge case: deck with fewer cards than session size in src/stores/frenzy.ts — session runs with available cards, no error
- [x] T054 [P] Handle edge case: card with empty front or back in src/services/frenzyEngine.ts — skip cards where front or back is empty string in selectCardsForFrenzy
- [x] T055 [P] Add keyboard accessibility to FrenzyCard.vue in src/components/flashcards/ — number keys 1-4 select multiple-choice options, Enter submits typed answer, Escape ends session
- [x] T056 [P] Add mobile touch targets (min 44x44px) and safe-area insets to all frenzy components in src/components/flashcards/
- [x] T057 Run quickstart.md validation — follow all walkthrough steps end-to-end, verify each described behavior matches implementation
- [x] T058 Run type check (bun run type-check) and fix any type errors across all new files
- [x] T059 Run full test suite (bun run test:unit) and verify all tests pass

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 (types and scaffolds must exist)
- **Phase 3 (US1 — Core Frenzy)**: Depends on Phase 2 (engine functions needed)
- **Phase 4 (US2 — SR Weighting)**: Depends on Phase 3 (needs working frenzy session)
- **Phase 5 (US3 — Scoring UI)**: Depends on Phase 3 (needs working frenzy session)
- **Phase 6 (US4 — Mistake Review)**: Depends on Phase 3 (needs results data)
- **Phase 7 (US5 — Multi-Deck)**: Depends on Phase 3 (needs working single-deck frenzy)
- **Phase 8 (US6 — Persistence)**: Depends on Phase 3 (needs working session to persist)
- **Phase 9 (Settings)**: Depends on Phase 3 (needs working session to configure)
- **Phase 10 (Polish)**: Depends on all prior phases

### User Story Dependencies

- **US1 (P1)**: Depends on Foundational only — MVP
- **US2 (P1)**: Depends on US1 (extends card display with adaptive mode)
- **US3 (P2)**: Can start after US1 — independent scoring UI layer
- **US4 (P2)**: Can start after US1 — independent results feature
- **US5 (P3)**: Can start after US1 — independent entry point
- **US6 (P2)**: Can start after US1 — independent persistence layer

### Parallel Opportunities After Phase 3

```
Phase 3 (US1) complete
     ├── Phase 4 (US2) ─┐
     ├── Phase 5 (US3) ─┤
     ├── Phase 6 (US4) ─┼── All can run in parallel
     ├── Phase 7 (US5) ─┤
     ├── Phase 8 (US6) ─┤
     └── Phase 9 (Settings)┘
              │
         Phase 10 (Polish)
```

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Types/models before services
- Services before store actions
- Store actions before components
- Components before view integration

---

## Parallel Example: Phase 2 (Foundational)

```
# All test tasks can run in parallel (different test describe blocks, same file):
T009, T010, T011, T012, T013, T014 — all [P] in frenzyEngine.spec.ts

# After tests written, implementation tasks with [P] can run in parallel:
T017, T018, T019 — different functions, same file but no shared state
# T015, T016 are sequential (T016 depends on card pool from T015 logic)
```

## Parallel Example: Phase 3 (US1)

```
# All test tasks can run in parallel:
T020, T021, T022, T023 — all [P] in frenzy.spec.ts

# After store implemented, component tasks can run in parallel:
T029 (FrenzyCard.vue), T030 (FrenzyProgress.vue) — different files, no dependencies
# T031 (FlashcardFrenzyView.vue) depends on T029 + T030
# T032 (DeckList.vue) is independent — can run in parallel with T029/T030
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (scaffolds)
2. Complete Phase 2: Foundational (frenzy engine)
3. Complete Phase 3: User Story 1 (core frenzy loop)
4. **STOP and VALIDATE**: Launch app, navigate to flashcards, tap Frenzy on a deck, play through cards, verify results
5. MVP delivered — learner can play frenzy sessions

### Incremental Delivery

1. Setup + Foundational + US1 → MVP with single-deck frenzy
2. Add US2 → Adaptive answer mode + verified weighting
3. Add US3 → Scoring animations and polish (parallel with US4)
4. Add US4 → Mistake review after session (parallel with US3)
5. Add US5 → Multi-deck support
6. Add US6 + Settings → Persistence and configuration
7. Polish → Edge cases, accessibility, final validation

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable after US1
- TDD is mandatory per constitution: write failing tests first
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
