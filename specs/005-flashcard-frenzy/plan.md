# Implementation Plan: Flashcard Frenzy

**Branch**: `005-flashcard-frenzy` | **Date**: 2026-05-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-flashcard-frenzy/spec.md`

## Summary

Add a Duolingo-style "Flashcard Frenzy" mode that presents due flashcards in a fast-paced, timed session with streak tracking, combo scoring, and proper SM-2 spaced repetition weighting. The feature integrates with the existing flashcard store and spaced repetition service, adding a new frenzy store, card selection engine, and dedicated UI views for session play, results, and mistake review.

The user's suggestion to place a frenzy button on each deck is the right approach — each deck card in the DeckList gets a "Frenzy" button that launches a frenzy session for that deck's due cards. A multi-deck frenzy option is available from the main flashcards screen for combined review.

## Technical Context

**Language/Version**: TypeScript ~6.0.0, Vue 3.5.32

**Primary Dependencies**: Vue 3, Vue Router 5.0.4, Pinia 3.0.4, pinia-plugin-persistedstate 4.7.1, Vite 8.0.8

**Storage**: localStorage via Pinia persist plugin with custom Map/Set serializer

**Testing**: Vitest 4.1.4, @vue/test-utils 2.4.6, Playwright 1.60.0

**Target Platform**: Web (mobile-responsive SPA), offline-capable via localStorage

**Project Type**: Single-page web application (Vue 3 SPA)

**Performance Goals**: Card transitions under 100ms, timer countdown smooth at 60fps, full session (20 cards) completable in under 3 minutes

**Constraints**: Offline-capable (no server dependency for core frenzy loop), mobile-first responsive design, must reuse existing SM-2 algorithm

**Scale/Scope**: Single user, local data, ~100-500 flashcards across decks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Security-First | PASS | No new external inputs — frenzy operates on existing local flashcard data. No API keys or auth changes. Input boundaries already validated by existing card creation flow. |
| II. Performance | PASS | Card selection is O(n) on due cards (filtered from Map). Timer uses `requestAnimationFrame` or CSS animation — no heavy computation. Bounded session size (configurable, default 20). |
| III. Dependency Safety | PASS | No new dependencies required. Feature built entirely with existing Vue 3, Pinia, and Vue Router stack. |
| IV. Test-First | PASS | Plan includes unit tests for frenzy card selection, SM-2 integration, scoring logic, and component tests for frenzy UI. TDD workflow will be followed. |
| V. Specification Compliance | PASS | Each FR and SC from the spec maps to a concrete implementation artifact and test. Compliance matrix will be produced at delivery. |

All gates pass. No violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/005-flashcard-frenzy/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
└── tasks.md             # Phase 2 output (via /speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── components/
│   └── flashcards/
│       ├── FlashcardView.vue          # Existing — reused for card display
│       ├── DeckList.vue               # Existing — add frenzy button per deck
│       ├── FrenzyCard.vue             # NEW — timed card with countdown + answer input
│       ├── FrenzyProgress.vue         # NEW — session progress bar + streak/score HUD
│       └── FrenzyResults.vue          # NEW — session summary + mistake review
├── views/
│   ├── FlashcardsView.vue             # Existing — add multi-deck frenzy entry point
│   └── FlashcardFrenzyView.vue        # NEW — frenzy session orchestrator
├── stores/
│   └── frenzy.ts                      # NEW — frenzy session state management
├── services/
│   ├── spacedRepetition.ts            # Existing — reused as-is
│   └── frenzyEngine.ts                # NEW — card selection, scoring, session logic
├── types/
│   └── index.ts                       # Existing — add frenzy types
└── router/
    └── index.ts                       # Existing — add frenzy route

tests/
└── unit/
    ├── frenzyEngine.spec.ts           # NEW — card selection, scoring tests
    └── frenzy.store.spec.ts           # NEW — store action/getter tests
```

**Structure Decision**: Follows the existing single-project Vue SPA layout. New frenzy components live alongside existing flashcard components. A separate `frenzy.ts` store keeps frenzy session state isolated from deck/card CRUD state, matching how `exercise.ts` is separate from content stores.

## Complexity Tracking

No violations. No complexity justifications needed.
