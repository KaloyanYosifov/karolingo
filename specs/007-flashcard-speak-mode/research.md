# Phase 0 Research: Flashcard Speak Mode

All decisions below were settled during the approved design (`docs/specs/2026-06-25-flashcard-speak-mode-design.md`) and brainstorming. No `NEEDS CLARIFICATION` remain.

## R1: Placement of the speak feature

- **Decision**: A dedicated per-deck **Speak** mode launched from the deck list, parallel to Frenzy (its own route + view).
- **Rationale**: Keeps the established flip-and-self-grade review untouched and mirrors a pattern users already know (Frenzy). Cleanest separation of interaction models.
- **Alternatives considered**: (a) a toggle inside `FlashcardReviewView` — rejected, mixes two interaction models in one view; (b) replacing self-grading globally — rejected, removes the manual grading path some study styles rely on.

## R2: Recall vs shadowing direction

- **Decision**: **Recall** — show the English back, learner produces and pronounces the German front (the scoring target).
- **Rationale**: Tests retrieval + pronunciation together, the higher-value loop for a card the learner is revising. Shadowing (reading shown German) is already covered by the standalone `/speaking` trainer.
- **Alternatives considered**: Shadowing (duplicates the trainer); a both-with-toggle (extra UI for little gain in this context).

## R3: How the score drives spaced repetition

- **Decision**: **Auto-grade** — map the scorer's 0–100 `overall` to its existing 0–5 SM-2 `quality` and call `flashcardStore.reviewCard(cardId, quality)`. Only the committed (Next) attempt writes; retries never write.
- **Rationale**: The pure scorer already emits `quality` on the SM-2 scale (`pronunciation.ts` `summarize`). Reusing the card's own `reviewCard` keeps a **single** schedule per card — no parallel SR system. Matches the Duolingo-like auto-graded feel chosen in brainstorming.
- **Alternatives considered**: (a) routing through the speaking store's own SR records — rejected, creates a confusing dual schedule for the same content; (b) score-as-guidance with manual self-grade — rejected per the auto-grade decision.

## R4: Synonym acceptance and coaching tip

- **Decision**: Reuse **both** the LLM synonym acceptance (`judgeSynonyms` + `applySynonyms`) and the coaching tip (`pronunciationTip`), gated by existing settings, with the existing 8s time-box and empty-verdict fallback.
- **Rationale**: Recall direction invites valid alternative German answers; without acceptance, correct production would be marked wrong and unfairly lower the card's grade. Identical behavior to the speaking trainer keeps one mental model and one code path.
- **Alternatives considered**: synonyms-only (loses coaching value); neither (exact-word-only penalizes correct synonyms). Both rejected.

## R5: Queue ordering

- **Decision**: Build the session from `getDueCards(deckId)`, sorted **most-overdue first, then lowest ease-factor**.
- **Rationale**: Reuses Frenzy's proven prioritization (overdue duration, then struggling cards by low ease). The SM-2 fields already encode the right priorities; no custom weighting needed.
- **Alternatives considered**: random shuffle (doesn't prioritize weak cards); a new weighting formula (unnecessary complexity).

## R6: Sharing the attempt orchestration

- **Decision**: Extract `SpeakingView`'s inline record→score→synonym→tip logic into a `usePronunciationAttempt` composable; both `SpeakingView` and `FlashcardSpeakView` consume it.
- **Rationale**: Single source of truth for scoring + synonym + tip; avoids duplicating the time-boxing and gating logic. `SpeakingView` behavior is unchanged and stays covered by its existing tests.
- **Alternatives considered**: copy the logic into the new view — rejected (DRY violation, two places to maintain).

## R7: Multi-line prompt for phrase cards

- **Decision**: The recall prompt shows the **first line only** of a card's `back` (the meaning); word cards have a single-line back so this is a no-op.
- **Rationale**: Phrase-deck backs store `meaning\n\nexample\ntranslation`; the full text is unnecessary and noisy as a recall cue.
- **Alternatives considered**: show full back (verbose, leaks example that may contain the answer).

## R8: Route placement to avoid shadowing

- **Decision**: Register `/flashcards/:deckId/speak` (name `flashcard-speak`) after the static `/flashcards/frenzy` route.
- **Rationale**: `:deckId/speak` is structurally distinct from `:deckId`, so `flashcard-review` is unaffected; ordering keeps the static frenzy path from being captured by the param route.
- **Alternatives considered**: query param on the review route (muddies the existing route's contract).
