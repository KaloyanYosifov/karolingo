# Phase 1 Data Model: Flashcard Speak Mode

**No schema changes, no new persisted types.** This feature maps existing data in memory and writes only through the existing card review action.

## Existing entities (reused, unchanged)

### Flashcard (`src/types`)

Already defined. Relevant fields:

- `id: string`
- `front: string` — German answer (the **speaking target**)
- `back: string` — English meaning / definition (the **prompt**; phrase decks store a multi-line value `meaning\n\nexample\ntranslation`)
- `deckId: string`
- SM-2 state: `interval`, `repetition`, `efactor`, `dueDate`
- `sourceType`, `sourceId`, `createdAt`

Speak mode **reads** the due set (`getDueCards(deckId)`) and **writes** only the SM-2 fields via `reviewCard(id, quality)` — exactly as flip-review and Frenzy do.

### SpeakingItem (`src/types`)

The shape `SpeakingCard`/`PronunciationFeedback` already consume:

- `id: string`
- `german: string` — target to pronounce
- `english?: string` — prompt

### PronunciationResult (`src/types`)

Produced by `scoreAttempt` (+ `applySynonyms`). Reused unchanged:

- `target`, `transcript`
- `perWord: ScoredWord[]` (`good | shaky | missed | wrong | variant`)
- `intelligibility`, `clarity`, `overall` (0–100)
- `quality` (0–5, SM-2 scale)
- `troubleWords: string[]`
- `itemId`, `attemptedAt` (attached by the caller)

## In-memory mappings (this feature)

### Card → SpeakingItem

```text
cardToItem(card) => {
  id:      card.id,
  german:  card.front,        // pronunciation target
  english: cardPrompt(card),  // recall prompt
}
```

### cardPrompt(card)

```text
cardPrompt(card) => first non-empty line of card.back (trimmed)
```

Word cards: single-line back → returned as-is. Phrase cards: returns the meaning line only.

### Session queue

```text
queue = getDueCards(deckId)
          .sort(by mostOverdue(dueDate) DESC, then efactor ASC)
```

Held in component state for the session. Empty queue → empty-state screen.

### Per-attempt result accumulation

```text
results: PronunciationResult[]   // pushed on each committed (Next) attempt
```

Used to render the end-of-session `SpeakingResults` summary. Not persisted beyond each card's `reviewCard` write.

## Write path (the only state change)

```text
on Next:
  reviewCard(card.id, result.quality)   // SM-2 update on the card itself
  results.push(result)
  advance index
```

`result.quality` is the existing `summarize()` mapping `clamp(round(overall / 20), 0, 5)`. Retries call `reset()` and do **not** write.

## State transitions (session)

```text
mounted → build queue
  ├─ empty  → EMPTY (back to decks)
  └─ ready  → PROMPT(card)
PROMPT --record--> SCORING --ok--> FEEDBACK(result)
                              └--error--> PROMPT (error banner, no write)
FEEDBACK --try again--> PROMPT(card)            (no SR write)
FEEDBACK --next--> reviewCard + push result
                    ├─ more cards → PROMPT(next)
                    └─ last card  → SUMMARY(results)
SUMMARY --again--> build queue ;  --exit--> /flashcards
any state --exit--> /flashcards  (committed cards keep updates)
```
