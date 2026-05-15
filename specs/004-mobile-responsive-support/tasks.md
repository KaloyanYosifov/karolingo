# Tasks: Mobile Responsive Support

**Input**: Design documents from `specs/004-mobile-responsive-support/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Not explicitly requested in the specification. Test tasks are included only for the new `useVisualViewport` composable (the sole new JS) and a Playwright mobile viewport smoke test per the plan's testing phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup

**Purpose**: Global CSS foundation and viewport configuration that all pages depend on

- [x] T001 Update viewport meta tag to include `viewport-fit=cover` in `index.html`
- [x] T002 [P] Fix base font-size from 15px to 16px in `src/assets/base.css`
- [x] T003 [P] Add CSS custom properties for responsive spacing (`--page-padding`, `--card-padding`, `--grid-gap`) with mobile overrides via `@media (max-width: 480px)` in `src/assets/base.css`
- [x] T004 [P] Add global text overflow handling (`overflow-wrap: break-word`, `hyphens: auto`) and `lang="de"` attribute support in `src/assets/main.css`
- [x] T005 [P] Add responsive heading typography using `clamp()` for h1 and h2 in `src/assets/main.css`
- [x] T006 [P] Replace any `100vh` usage with `100dvh` in `src/assets/main.css` and `src/App.vue`

---

## Phase 2: Foundational (App Shell)

**Purpose**: Layout and navigation changes that MUST be complete before any view-level work

**CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Add `env(safe-area-inset-bottom)` padding to `.bottom-nav` in `src/App.vue`
- [x] T008 Add `env(safe-area-inset-top)` padding to `.main-content` in `src/App.vue`
- [x] T009 Update `.main-content` padding-bottom to account for safe area + bottom nav height in `src/App.vue`
- [x] T010 Verify and adjust bottom nav item sizing for 7 items within 375px width (ensure each item is still ≥44px tap target) in `src/App.vue`
- [x] T011 Create `useVisualViewport` composable for iOS keyboard height detection in `src/composables/useVisualViewport.ts`

**Checkpoint**: Foundation ready — app shell is mobile-safe and keyboard detection is available. User story implementation can begin.

---

## Phase 3: User Story 1 — Browse and Navigate on Mobile (Priority: P1)

**Goal**: Every page loads within the 375pt viewport without horizontal scrolling. Text is readable, buttons are tappable, and navigation feels natural on a small screen.

**Independent Test**: Open every page on a 375×812pt viewport. Confirm no horizontal overflow, all nav items reachable, all text legible at default zoom.

### Implementation for User Story 1

- [x] T012 [P] [US1] Add `@media (max-width: 480px)` responsive padding and layout adjustments to `src/views/HomeView.vue` — refine existing 600px breakpoint for 375px, ensure stats grid and links grid fit
- [x] T013 [P] [US1] Add `@media (max-width: 480px)` responsive container padding and heading sizing to `src/views/ChatView.vue`
- [x] T014 [P] [US1] Add `@media (max-width: 480px)` responsive container padding and button layout to `src/views/ExerciseView.vue`
- [x] T015 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/ResultsView.vue` — ensure results cards and feedback stack correctly
- [x] T016 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/FlashcardsView.vue`
- [x] T017 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/FlashcardReviewView.vue`
- [x] T018 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/PhrasesView.vue`
- [x] T019 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/ImportView.vue` — full-width form controls, touch-friendly upload area
- [x] T020 [P] [US1] Add `@media (max-width: 480px)` responsive layout to `src/views/SettingsView.vue` — full-width form controls
- [x] T021 [P] [US1] Ensure `src/views/AboutView.vue` fits viewport at 375px (replace desktop-only 1024px media query)
- [x] T022 [US1] Visually verify all 11 pages at 375×812pt viewport using dev-browser or Chrome DevTools — no horizontal overflow, text readable, nav accessible

**Checkpoint**: All pages render correctly at 375px width. Core navigation and readability requirements (FR-001, FR-003, FR-007, FR-010) are met.

---

## Phase 4: User Story 2 — Complete an Exercise Session on Mobile (Priority: P1)

**Goal**: Learners can read prompts, type answers with on-screen keyboard, select options, and view results on mobile without keyboard covering inputs or content being cut off.

**Independent Test**: Complete a full exercise flow (start → answer → results) on a 375×812pt viewport. Input fields scroll into view when focused.

### Implementation for User Story 2

- [x] T023 [P] [US2] Add mobile-responsive word tile wrapping and reduced padding/margins at 480px breakpoint in `src/components/exercises/SentenceBuilder.vue`
- [x] T024 [P] [US2] Add mobile layout stacking for match pairs at 480px breakpoint in `src/components/exercises/WordMatcher.vue`
- [x] T025 [P] [US2] Add full-width input styling at 480px breakpoint in `src/components/exercises/FillBlank.vue`
- [x] T026 [P] [US2] Add mobile-responsive tile sizing at 480px breakpoint in `src/components/common/WordTile.vue`
- [x] T027 [P] [US2] Add mobile panel height and layout adjustment in `src/components/corrections/ExerciseChatPanel.vue`
- [x] T028 [P] [US2] Add mobile-responsive summary layout in `src/components/corrections/CorrectionSummary.vue`
- [x] T029 [P] [US2] Adjust tooltip positioning for mobile viewports in `src/components/corrections/CorrectionTooltip.vue`
- [x] T030 [P] [US2] Add mobile-responsive error highlight sizing in `src/components/corrections/ErrorHighlight.vue`
- [x] T031 [P] [US2] Add mobile-responsive banner width in `src/components/common/FeedbackBanner.vue`
- [x] T032 [US2] Visually verify complete exercise flow (SentenceBuilder, WordMatcher, FillBlank → Results) at 375×812pt viewport — confirm input fields visible, tiles wrap, results readable

**Checkpoint**: Exercise flow is fully functional at 375px. Requirements FR-002, FR-005, FR-008 are met for exercise components.

---

## Phase 5: User Story 3 — Chat with an AI Agent on Mobile (Priority: P1)

**Goal**: Learners can read message history, type messages, send them, and read AI responses. Chat input stays anchored above the keyboard, messages wrap properly.

**Independent Test**: Open a chat at 375×812pt, send messages, verify input stays accessible and messages wrap within viewport.

### Implementation for User Story 3

- [x] T033 [P] [US3] Integrate `useVisualViewport` composable into ChatInput to offset input bar above iOS keyboard in `src/components/chat/ChatInput.vue`
- [x] T034 [P] [US3] Increase message bubble max-width from 75% to 85-90% on mobile via 480px breakpoint in `src/components/chat/ChatMessage.vue`
- [x] T035 [P] [US3] Add mobile grid layout for agent selection at 480px breakpoint in `src/components/chat/AgentSelector.vue`
- [x] T036 [P] [US3] Add mobile card sizing at 480px breakpoint in `src/components/chat/AgentCard.vue`
- [x] T037 [P] [US3] Add mobile form layout at 480px breakpoint in `src/components/chat/AgentEditor.vue`
- [x] T038 [US3] Visually verify chat flow at 375×812pt viewport — send messages, confirm input accessible, messages wrap, agent selector usable

**Checkpoint**: Chat is fully functional on mobile. Requirements FR-005, FR-006, FR-008, FR-011 are met for chat.

---

## Phase 6: User Story 4 — Review Flashcards on Mobile (Priority: P2)

**Goal**: Learners can see card content clearly, flip cards with a tap, and navigate between cards on mobile without truncation.

**Independent Test**: Open a flashcard deck at 375×812pt and review cards. Verify content visible, flip works, navigation smooth.

### Implementation for User Story 4

- [x] T039 [P] [US4] Add mobile card content sizing and ensure no truncation at 480px breakpoint in `src/components/flashcards/FlashcardView.vue`
- [x] T040 [P] [US4] Add mobile deck list item sizing at 480px breakpoint in `src/components/flashcards/DeckList.vue`
- [x] T041 [P] [US4] Add mobile editor form layout at 480px breakpoint in `src/components/flashcards/DeckEditor.vue`
- [x] T042 [US4] Visually verify flashcard review flow at 375×812pt viewport — deck selection, card display, flip animation, navigation

**Checkpoint**: Flashcard review is fully functional on mobile. SC-005 verified.

---

## Phase 7: User Story 5 — Manage Settings and Import Content on Mobile (Priority: P3)

**Goal**: Settings and Import pages have touch-friendly form elements and proper sizing on mobile.

**Independent Test**: Open Settings and Import at 375×812pt. Verify form controls are touch-sized and file import triggers mobile picker.

### Implementation for User Story 5

- [x] T043 [P] [US5] Add mobile-responsive phrase card width at 480px breakpoint in `src/components/phrases/PhraseCard.vue`
- [x] T044 [P] [US5] Add mobile category navigation layout at 480px breakpoint in `src/components/phrases/CategoryList.vue`
- [x] T045 [US5] Visually verify Settings, Import, and Phrases pages at 375×812pt viewport — form controls usable, upload area touch-friendly, phrase cards stack correctly

**Checkpoint**: All secondary pages are functional on mobile. All 11 pages now pass mobile viewport requirements.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final verification, testing, and quality assurance across all user stories

- [x] T046 Write Playwright E2E test that loads each of the 11 routes at 375×812pt viewport and asserts no horizontal overflow in `tests/e2e/mobile-viewport.spec.ts`
- [x] T047 [P] Write unit test for `useVisualViewport` composable in `tests/unit/composables/useVisualViewport.spec.ts`
- [x] T048 Run existing test suite (`npm run test:unit` and `npm run test:e2e`) to verify no regressions
- [x] T049 Run linter and type checker (`npm run lint` and `npm run type-check`) to verify clean output
- [x] T050 Create FR/SC compliance matrix mapping each functional requirement and success criterion to its verification evidence in `specs/004-mobile-responsive-support/compliance.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 completion — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Phase 2 — view-level layout fixes for all pages
- **US2 (Phase 4)**: Depends on Phase 2 — can run in parallel with US1 (different component files)
- **US3 (Phase 5)**: Depends on Phase 2 + T011 (useVisualViewport) — can run in parallel with US1/US2
- **US4 (Phase 6)**: Depends on Phase 2 — can run in parallel with US1/US2/US3
- **US5 (Phase 7)**: Depends on Phase 2 — can run in parallel with other stories
- **Polish (Phase 8)**: Depends on all user stories being complete

### User Story Dependencies

- **US1 (P1)**: View-level layout — touches all 11 view files. Independent of component-level stories.
- **US2 (P1)**: Exercise components — different files from US1 views. Can run in parallel with US1.
- **US3 (P1)**: Chat components — different files from US1 views and US2 exercises. Can run in parallel.
- **US4 (P2)**: Flashcard components — different files. Can run in parallel with all P1 stories.
- **US5 (P3)**: Phrases + final verification — different files. Can run in parallel.

### Within Each User Story

- All component-level tasks marked [P] within a story can run in parallel (different files)
- Visual verification task (last in each phase) depends on all implementation tasks in that phase
- No cross-story file conflicts — each component file is modified by exactly one user story

### Parallel Opportunities

- T002, T003, T004, T005, T006 can all run in parallel (different files/sections)
- Within Phase 2, T007-T010 are sequential (same file: App.vue), T011 is parallel (new file)
- All user story phases (3-7) can run in parallel (no shared files between stories)
- Within each story, all [P] tasks can run in parallel

---

## Parallel Example: User Story 2 (Exercises)

```bash
# Launch all exercise component tasks together (different files):
Task: "T023 — SentenceBuilder.vue mobile wrapping"
Task: "T024 — WordMatcher.vue mobile stacking"
Task: "T025 — FillBlank.vue full-width input"
Task: "T026 — WordTile.vue mobile sizing"
Task: "T027 — ExerciseChatPanel.vue mobile height"
Task: "T028 — CorrectionSummary.vue mobile layout"
Task: "T029 — CorrectionTooltip.vue mobile positioning"
Task: "T030 — ErrorHighlight.vue mobile sizing"
Task: "T031 — FeedbackBanner.vue mobile width"

# Then verify:
Task: "T032 — Visual verification of exercise flow at 375×812pt"
```

---

## Parallel Example: All User Stories at Once

```bash
# After Phase 2 completes, launch all stories in parallel:
Story US1: T012-T022 (view-level files)
Story US2: T023-T032 (exercise + correction components)
Story US3: T033-T038 (chat components)
Story US4: T039-T042 (flashcard components)
Story US5: T043-T045 (phrases components)

# No file conflicts between stories — safe to parallelize fully
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001-T006)
2. Complete Phase 2: Foundational (T007-T011)
3. Complete Phase 3: User Story 1 (T012-T022)
4. **STOP and VALIDATE**: All 11 pages render at 375px, no horizontal overflow
5. This alone satisfies FR-001, FR-003, FR-007, FR-010

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 (all views) → All pages fit viewport (MVP!)
3. Add US2 (exercises) → Exercise flow polished on mobile
4. Add US3 (chat) → Chat keyboard handling complete
5. Add US4 (flashcards) → Flashcard review polished
6. Add US5 (phrases/settings/import) → All secondary pages polished
7. Polish → Tests, compliance matrix, no regressions

### Parallel Strategy

With multiple agents:
1. All agents complete Setup + Foundational together
2. Once Foundational is done:
   - Agent A: US1 (view files)
   - Agent B: US2 (exercise components)
   - Agent C: US3 (chat components)
   - Agent D: US4 + US5 (flashcard + phrases components)
3. No file conflicts — each story touches unique files

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable at 375×812pt viewport
- All CSS changes use `@media (max-width: 480px)` breakpoint per the UI contract
- No new dependencies — all CSS-only except the `useVisualViewport` composable
- Use the frontend-design plugin (`/frontend-design`) for UI consultation during implementation
- Install bun globally (`npm i -g bun`) if needed to run the dev server
