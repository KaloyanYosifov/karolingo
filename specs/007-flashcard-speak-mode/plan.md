# Implementation Plan: Flashcard Speak Mode

**Branch**: `007-flashcard-speak-mode` | **Date**: 2026-06-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-flashcard-speak-mode/spec.md`

**Design reference**: [docs/specs/2026-06-25-flashcard-speak-mode-design.md](../../docs/specs/2026-06-25-flashcard-speak-mode-design.md)

## Summary

Add a per-deck **Speak** review mode (parallel to Frenzy) that runs a deck's due flashcards through the existing speaking pipeline in **recall** direction: the learner sees the English prompt, speaks the German answer, gets per-word feedback and a 0–100 score, and the score auto-maps to an SM-2 quality that updates the card's own review schedule via the existing `reviewCard`. Valid German synonyms are accepted and a short coaching tip is offered, both reusing the speaking trainer's LLM behavior gated by existing settings.

Technical approach: **maximum reuse**. The only refactor is extracting `SpeakingView`'s inline record→score→synonym→tip orchestration into a `usePronunciationAttempt` composable consumed by both `SpeakingView` (unchanged behavior) and the new `FlashcardSpeakView`. New surface: a `Speak` button in `DeckList`, a `/flashcards/:deckId/speak` route, and `FlashcardSpeakView`. No new types, stores, server endpoints, or scoring changes.

## Technical Context

**Language/Version**: TypeScript 5.x, Vue 3 (`<script setup>`), Node/Bun runtime

**Primary Dependencies**: Vue 3, Vue Router, Pinia (+ persistedstate), Vitest, @vue/test-utils, Playwright. All already present — **no new dependencies**.

**Storage**: Existing Pinia stores persisted via `pinia-plugin-persistedstate` with the `apiPersist` mirror. Speak mode writes only through the existing `flashcardStore.reviewCard`; no new persistence.

**Testing**: Vitest (unit/component), Playwright (E2E). Per constitution Principle IV (Test-First).

**Target Platform**: Browser SPA (desktop + mobile responsive), local dev over https.

**Project Type**: Web application (Vue SPA frontend + thin Bun server). This feature is frontend-only.

**Performance Goals**: Feedback rendered immediately after scoring; optional LLM synonym/tip assistance time-boxed (8s) with fallback so feedback never blocks indefinitely (SC-006).

**Constraints**: No server or scorer algorithm changes. Existing review, Frenzy, and speaking-trainer flows must remain unchanged (FR-013, SC-005). Offline-capable except the optional LLM assistance, which degrades gracefully.

**Scale/Scope**: ~1 new view, 1 new composable (extracted), 1 button + 1 route, plus tests. Decks range from a handful to hundreds of cards; the session operates only on the due subset.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Security-First**: No new input boundaries or endpoints. Audio capture, the `/api/pronounce` endpoint, and its size/mime guards already exist and are unchanged. The `:deckId` route param is used only to look up an existing local deck (no injection surface). LLM prompts reuse the existing, already-reviewed helpers. **PASS** — security review limited to confirming no new attack surface.
- **II. Performance**: Reuses existing transcription/scoring. Per-attempt LLM assistance is time-boxed with fallback (SC-006). Queue building is O(n log n) over a deck's cards (sort), bounded by deck size. No unbounded caches/queues. **PASS**.
- **III. Dependency Safety**: **No new dependencies.** Lockfile unchanged. **PASS**.
- **IV. Test-First**: Plan mandates writing failing Vitest unit/component tests (composable + view) and a Playwright E2E before/alongside implementation, plus keeping existing `SpeakingView` tests green. **PASS** (enforced in tasks ordering).
- **V. Specification Compliance**: A compliance matrix maps every FR/SC to a test or check (see quickstart.md). **PASS**.

**Result**: All gates pass. No violations → Complexity Tracking section omitted.

## Project Structure

### Documentation (this feature)

```text
specs/007-flashcard-speak-mode/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output (incl. compliance matrix)
├── contracts/
│   └── usePronunciationAttempt.md   # Composable + view UI contract
├── checklists/
│   └── requirements.md  # From /speckit-specify
└── tasks.md             # /speckit-tasks output (not created here)
```

### Source Code (repository root)

```text
src/
├── composables/
│   ├── usePronunciationAttempt.ts        # NEW (extracted from SpeakingView)
│   ├── useAudioRecorder.ts               # reused as-is
│   └── useSpeechSynthesis.ts             # reused as-is
├── views/
│   ├── FlashcardSpeakView.vue            # NEW
│   ├── SpeakingView.vue                  # MODIFIED (consume composable, no behavior change)
│   ├── FlashcardReviewView.vue           # reference shell (unchanged)
│   └── FlashcardFrenzyView.vue           # reference for queue ordering (unchanged)
├── components/
│   ├── flashcards/DeckList.vue           # MODIFIED (add Speak button + handler)
│   └── speaking/                         # SpeakingCard, PronunciationFeedback, SpeakingResults — reused as-is
├── services/
│   ├── pronunciation.ts                  # reused as-is (no change)
│   ├── llm.ts                            # reused as-is (judgeSynonyms, pronunciationTip)
│   └── api.ts                            # reused as-is (apiPronounce)
├── stores/
│   └── flashcard.ts                      # reused as-is (reviewCard, getDueCards)
└── router/index.ts                       # MODIFIED (add flashcard-speak route)

src/composables/__tests__/usePronunciationAttempt.spec.ts   # NEW
src/views/__tests__/FlashcardSpeakView.spec.ts              # NEW (or alongside existing view tests)
tests/e2e/flashcards.spec.ts                                # EXTENDED (speak flow)
```

**Structure Decision**: Existing single Vue SPA layout under `src/` with co-located/`__tests__` Vitest specs and `tests/e2e` Playwright specs. The feature slots into the established `views/`, `components/flashcards/`, `composables/`, and `router/` directories — no new top-level structure.

## Phase 0 — Research

All technical unknowns were resolved during the approved design. `research.md` records the key decisions (placement, direction, grading, LLM reuse, queue ordering, composable extraction, multi-line prompt handling) with rationale and rejected alternatives. No open `NEEDS CLARIFICATION`.

## Phase 1 — Design & Contracts

- `data-model.md`: the in-memory `Flashcard → SpeakingItem` mapping, the reused `PronunciationResult`, and the score→quality→`reviewCard` flow. No schema changes.
- `contracts/usePronunciationAttempt.md`: the composable's public surface and the `FlashcardSpeakView` UI contract (states, actions, SR-write rule).
- `quickstart.md`: manual end-to-end smoke test + FR/SC compliance matrix.
- Agent context: update the SPECKIT plan reference in `CLAUDE.md`.

## Phase 2 — Planning approach (for /speckit-tasks)

Tasks will follow TDD order per user story: (US1 core) extract composable + its failing tests → make green; add route + DeckList button; build `FlashcardSpeakView` with failing component tests → make green; (US2) synonym acceptance assertions; (US3) tip + retry assertions; then E2E and the compliance/regression pass. Independent-test boundaries from the spec define the checkpoints.
