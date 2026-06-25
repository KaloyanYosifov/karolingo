# Flashcard Speak Mode — Design

**Date**: 2026-06-25
**Status**: Approved (design), pending implementation plan
**Goal**: Let a learner review a flashcard deck by *speaking* the answer aloud — a Duolingo-style "speak the card" loop — and have the pronunciation score drive each card's existing spaced-repetition schedule.

---

## Problem

The read-aloud speaking trainer (`/speaking`, design `2026-06-24`) gives per-word pronunciation feedback, but it draws only from the sentences and colloquial-phrase content and keeps its **own** parallel SR records. Flashcards — the learner's main recall surface, with hundreds of seeded and mistake-generated cards — can only be reviewed by flip-and-self-grade. There is no way to practice *producing and pronouncing* a card's German, and no way for spoken performance to feed the card's own schedule.

The speaking trainer was built from decoupled, reusable parts: a pure, target-agnostic scorer, a Whisper-with-word-probabilities endpoint, an audio-recorder composable, and presentational feedback components. A flashcard's German `front` is a valid speaking target, and the scorer already emits a 0–5 SM-2 `quality` — exactly what `flashcardStore.reviewCard` consumes. So this feature is mostly **wiring existing pieces into the flashcard flow**, not new machinery.

## Approach

A dedicated **Speak** mode per deck, launched like Frenzy. It runs the deck's due cards through the speaking pipeline in **recall** direction: show the English back, the learner says the German, Whisper transcribes with per-word probabilities, the pure scorer aligns spoken-vs-target and produces per-word red/amber/green feedback plus a 0–100 score. The score **auto-grades** the card — its `quality` (0–5) calls `reviewCard`, advancing the card's own SM-2 schedule. The local LLM is reused to accept valid German synonyms the learner produces and to offer a short coaching tip.

### Decisions (from brainstorming)

- **Placement**: a separate per-deck **Speak** mode, parallel to Frenzy — not a toggle inside normal review, not a replacement of self-grading elsewhere.
- **Direction**: **recall** — show the English back, produce and pronounce the German front (the scoring target).
- **Grading**: **auto-grade** — the score maps to an SM-2 quality and calls `reviewCard`; the learner sees feedback, then taps Next.
- **LLM extras**: reuse **both** synonym acceptance and the coaching tip, gated by the existing settings, identical to the speaking trainer.

## Non-goals (v1)

- A cross-deck "Speak All" (Frenzy has "Frenzy All"; this can follow later).
- Shadowing direction in this mode (the standalone `/speaking` trainer already covers read-aloud).
- Any new SR system — flashcard speaking writes to the card's existing SM-2 record only.
- Server or scorer changes — the scorer is already target-agnostic.

---

## Architecture

Maximum reuse. The only structural change is extracting SpeakingView's inline attempt orchestration into a composable so both the speaking trainer and the new flashcard view share one implementation.

```
DeckList (Speak button) ──route──▶ FlashcardSpeakView
                                        │ builds due queue (overdue → low ease)
                                        │ per card: SpeakingCard (recall)
                                        ▼
                              usePronunciationAttempt.score(card.front, blob)
                                        │
                          apiPronounce(blob,'de') → scoreAttempt → acceptSynonyms (LLM) → tip (LLM)
                                        │
                              PronunciationFeedback (per-word + score + tip)
                                        │ Next
                                        ▼
                          flashcardStore.reviewCard(card.id, result.quality)  ← only SR write
                                        │ end of queue
                                        ▼
                              SpeakingResults (accumulated results)
```

## Components

### 1. Entry point & routing

- **`src/components/flashcards/DeckList.vue`** — add a **Speak** button next to each deck's existing **Frenzy** button, disabled when the deck's due count is `0` (mirrors `startFrenzy`). It pushes the new named route with the deck id.
- **`src/router/index.ts`** — add `/flashcards/:deckId/speak` → name `flashcard-speak` → `FlashcardSpeakView.vue`. Declared after the static `/flashcards/frenzy` route so it cannot shadow it; `:deckId/speak` is structurally distinct from `:deckId`, so normal review (`flashcard-review`) is unaffected.

### 2. Shared composable — `src/composables/usePronunciationAttempt.ts` *(new, extracted)*

Lifts the record→score→synonym→tip orchestration currently inline in `SpeakingView.vue` into a reusable unit. No behavior change.

- State: `processing`, `errorMsg`, `result: PronunciationResult | null`, `tip`.
- `score(target: string, blob: Blob)` — calls `apiPronounce(blob, 'de')`, then `scoreAttempt(target, response)`, then `acceptSynonyms` (LLM `judgeSynonyms`, time-boxed at 8s, only when there are `wrong` substitutions), then `maybeFetchTip` (LLM `pronunciationTip`, gated by `settings.pronunciationTipsEnabled`, fetched in the background). Sets `result`/`tip`/`errorMsg`.
- `reset()` — clears `result`, `tip`, `errorMsg` (for "Try again").

`SpeakingView.vue` is refactored to consume this composable; its existing tests must remain green.

### 3. The view — `src/views/FlashcardSpeakView.vue` *(new)*

Mirrors `FlashcardReviewView`'s shell (exit button, progress bar `currentIndex+1 / total`, deck label, completion handling) but replaces the flip-card with the speaking flow.

- **On mount**: build the queue from `store.getDueCards(deckId)`, sorted **most-overdue first, then lowest ease-factor** (Frenzy's proven ordering). Empty queue → "No cards due" screen with a Back-to-Decks button.
- **Per card**: render `SpeakingCard` with `mode="recall"` and `:item="{ id: card.id, german: card.front, english: cardPrompt(card) }"`. The learner sees the English prompt, records, and produces the German. Mic is disabled (`busy`) while `processing`.
- **On record**: `usePronunciationAttempt().score(card.front, blob)`.
- **When `result` is set**: swap `SpeakingCard` for `PronunciationFeedback` (shows the German target, per-word red/amber/green, the transcript Whisper heard, intelligibility/clarity/overall, and the optional tip). Actions: **Try again** → `reset()` (no SR write); **Next**.
- **Next**: `flashcardStore.reviewCard(card.id, result.quality)` (auto-grade — the **only** SR write; retries never touch the schedule), push `result` onto a local `results: PronunciationResult[]`, advance the index.
- **End of queue**: render **`SpeakingResults`** with the accumulated `results` (avg score, trouble words). "Again" rebuilds the now-likely-empty due queue; "Exit"/home returns to `/flashcards`.

**Content note** — `cardPrompt(card)`: phrase-deck cards store a multi-line `back` (`meaning\n\nexample\ntranslation`). The recall prompt shows the **first line only** (the meaning); the full back is unnecessary to elicit the German. Word cards have a single-line `back`, so this is a no-op for them.

### 4. Reused as-is (no changes)

`src/services/api.ts` `apiPronounce`; `src/services/pronunciation.ts` `scoreAttempt` / `applySynonyms`; `src/services/llm.ts` `judgeSynonyms` / `pronunciationTip`; `src/composables/useAudioRecorder.ts`; `src/composables/useSpeechSynthesis.ts`; `src/components/speaking/SpeakingCard.vue`, `PronunciationFeedback.vue`, `SpeakingResults.vue`; `src/stores/flashcard.ts` `reviewCard` / `getDueCards`; `src/stores/settings.ts` toggles. **No new types, no store changes, no server changes.**

## Data model

No additions. The view maps `Flashcard → { id, german: front, english: prompt }` (the existing `SpeakingItem` shape) in memory and uses `PronunciationResult` unchanged. SR state lives where it already does — on the `Flashcard`.

## Testing

- **Composable (vitest)** — `usePronunciationAttempt`: happy path (score → result), synonym upgrade path (mock `judgeSynonyms` accepting a substitution → `variant`, recomputed score), tip fetched only when enabled and trouble words exist, error path sets `errorMsg`, `reset` clears state. Mock `apiPronounce` and the llm calls.
- **View (vitest)** — `FlashcardSpeakView`: builds the due queue in overdue/ease order; an attempt renders `PronunciationFeedback`; **Next** calls `reviewCard(card.id, quality)` with the score's quality and advances; **Try again** does *not* call `reviewCard`; empty deck shows the no-cards screen; end of queue renders `SpeakingResults` with accumulated results; `cardPrompt` trims a multi-line phrase back to its first line.
- **Regression** — existing `SpeakingView` tests stay green after the composable extraction.
- **E2E (playwright)** — extend the flashcards spec: from a deck with due cards, open Speak mode (mock `/api/pronounce`), record an attempt, assert per-word feedback + score appear, Next advances and the deck's due badge drops, finish the queue → results summary.

## Risks & mitigations

- **Whisper too forgiving in recall** → cards graded easier than deserved. Mitigation: clarity (per-word probability) penalizes mumbling even when recognized; auto-grade was the chosen trade-off and the score is visible, so a learner can self-correct by re-running the deck. Thresholds are the shared tunable constants in `pronunciation.ts`.
- **LLM synonym judge slow/offline** → already time-boxed at 8s with an empty-verdict fallback (reused). Feedback never stalls.
- **Multi-line phrase backs** → handled by `cardPrompt` trimming to the meaning line.
- **Route shadowing** → `/flashcards/:deckId/speak` declared after `/flashcards/frenzy`; distinct shape from `:deckId`.
