# Research: Flashcard Frenzy

**Feature**: 005-flashcard-frenzy | **Date**: 2026-05-17

## R1: Card Selection Strategy for Frenzy Mode

**Decision**: Prioritize cards by overdue duration first, then by lowest ease factor, using the existing `getDueCards()` from the flashcard store. New cards (never reviewed) are mixed in after all overdue cards.

**Rationale**: The SM-2 algorithm already computes `dueDate` and `efactor` for every card. Sorting by `(today - dueDate)` descending gives the most overdue cards first. Among equally overdue cards, lower `efactor` indicates the learner struggles more with that card. This matches Duolingo's behavior of prioritizing weak areas.

**Alternatives considered**:
- Random shuffle of due cards — rejected because it doesn't prioritize struggling cards
- Leitner box system — rejected because SM-2 is already implemented and proven effective
- Custom weighting formula — unnecessary complexity; SM-2 fields already encode the right priorities

## R2: Answer Mode — Recognition vs. Recall

**Decision**: Default to recognition (multiple choice with 4 options) for new and struggling cards (efactor < 2.0 or repetition < 3). Use recall (typed input) for cards the learner has reviewed 3+ times successfully. User can override in frenzy settings.

**Rationale**: Recognition is easier and reduces frustration for cards the learner hasn't mastered. Recall strengthens deeper memory for cards already partially learned. This progressive difficulty mirrors Duolingo's approach of starting with tapping/selecting and graduating to typing.

**Alternatives considered**:
- Always recognition — simpler but doesn't build recall strength
- Always recall — too punishing for new cards, leads to session abandonment
- User chooses per session — adds friction to session start; the adaptive approach is better

## R3: Multiple-Choice Distractor Generation

**Decision**: Generate distractors from other cards in the same deck (or cross-deck if multi-deck session). Select 3 distractors that are semantically similar when possible (same part of speech, similar word length) but always different from the correct answer.

**Rationale**: Good distractors should be plausible. Pulling from the learner's own card pool ensures distractors are real German words/phrases they've encountered. Matching part of speech prevents trivially easy elimination.

**Alternatives considered**:
- Random distractors from any card — too easy to distinguish
- LLM-generated distractors — adds API dependency and latency to an offline-capable feature
- Hardcoded distractor pools — doesn't scale with user's vocabulary

## R4: Timer Implementation

**Decision**: Use CSS animation for the visual countdown bar. Track elapsed time with `performance.now()` at card mount and compare on answer submission. No `setInterval` for the countdown — use a single `setTimeout` for expiration.

**Rationale**: CSS animations are GPU-accelerated and don't block the main thread. A single `setTimeout` is simpler and more reliable than managing `setInterval` for countdown display. `performance.now()` gives precise timing for response-time tracking.

**Alternatives considered**:
- `setInterval` with 100ms ticks — unnecessarily complex, accumulates drift
- `requestAnimationFrame` loop — overkill for a simple countdown bar
- Web Workers for timer — overengineered for a local-only feature

## R5: Scoring System Design

**Decision**: Base points per correct card = 100. Combo multiplier tiers: 1x (default), 2x (3 streak), 3x (5 streak), 4x (10 streak). Time bonus: +50 points if answered in under 3 seconds. Incorrect answer or timeout: 0 points, streak resets.

**Rationale**: Simple additive scoring with clear multiplier thresholds is easy to understand and satisfying. The time bonus rewards confidence without punishing careful thinking. Multiplier tiers at 3/5/10 give frequent small rewards with a stretch goal at 10.

**Alternatives considered**:
- Continuous multiplier (1.1x per correct) — less satisfying, no clear milestones
- Penalty points for wrong answers — discourages risk-taking and feels punitive
- ELO-style rating — too complex for a single-player learning tool

## R6: Session Persistence and Resume

**Decision**: Persist active frenzy session state in the Pinia frenzy store (which uses localStorage via the persist plugin). On mount, check for an incomplete session and offer to resume or abandon it.

**Rationale**: The persist plugin is already wired up for all stores. Storing the session state (card list, current index, results so far) is straightforward. This handles the edge case of accidental app closure without additional infrastructure.

**Alternatives considered**:
- Don't persist sessions — user loses progress on close (poor UX)
- IndexedDB for session state — unnecessary when localStorage + Pinia already works
- Service Worker background sync — overengineered for local-only state

## R7: Frenzy Entry Points

**Decision**: Two entry points per the user's suggestion:
1. A "Frenzy" button on each deck card in `DeckList.vue` — launches single-deck frenzy
2. A "Frenzy All" button on the main `FlashcardsView.vue` — launches multi-deck frenzy with deck selector

**Rationale**: The per-deck button matches the user's explicit request and provides the most direct path. It sits alongside the existing deck card UI. The "Frenzy All" option covers User Story 5 (P3) for cross-deck review.

**Alternatives considered**:
- Separate frenzy tab/page — adds navigation depth, slower to reach
- Only multi-deck frenzy — removes the quick single-deck path the user wants
- Frenzy from the home screen — possible future enhancement but not needed for MVP
