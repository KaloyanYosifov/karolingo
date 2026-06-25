# Contract: usePronunciationAttempt composable + FlashcardSpeakView UI

This feature is a frontend UI feature; its "contracts" are the composable's public surface and the view's interaction contract. No HTTP contract changes (the `/api/pronounce` endpoint is reused unchanged).

## Composable: `usePronunciationAttempt()`

Extracted verbatim from `SpeakingView`'s inline orchestration. Pure refactor — behavior identical to today.

### Returns

```ts
{
  processing: Ref<boolean>          // true while scoring an attempt
  errorMsg:   Ref<string>           // '' unless an attempt failed
  result:     Ref<PronunciationResult | null>
  tip:        Ref<string>           // '' unless a coaching tip was fetched
  score(target: string, blob: Blob): Promise<void>
  reset(): void
}
```

### Behavior

- `score(target, blob)`:
  1. `processing = true`, clear `errorMsg`.
  2. `response = await apiPronounce(blob, 'de')`.
  3. `scored = { ...scoreAttempt(target, response), itemId: <set by caller via target? no>, attemptedAt: now }`
     — itemId is attached by the **caller** after `score` resolves (the composable is item-agnostic), OR `score` accepts an optional `itemId`. **Decision**: `score(target, blob, itemId?)` attaches `itemId` when provided, so both callers stay simple.
  4. `scored = await acceptSynonyms(scored)` — only when `wrong` substitutions exist; calls `judgeSynonyms` time-boxed at 8s, falls back to `[]` (no upgrades) on timeout.
  5. set `result = scored`.
  6. `maybeFetchTip(scored)` in the background — only when `settings.pronunciationTipsEnabled` and `troubleWords.length > 0`; sets `tip` if the same result is still showing.
  7. On any thrown error: `errorMsg = 'Could not score that recording. Please try again.'`.
  8. Finally `processing = false`.
- `reset()`: clears `result`, `tip`, `errorMsg`.

### Invariant

`SpeakingView` consuming this composable produces the **same** observable behavior as before (its existing tests pass unchanged).

## View: `FlashcardSpeakView` (`/flashcards/:deckId/speak`)

### Inputs

- Route param `deckId` → existing deck via `flashcardStore`.

### States (see data-model state machine)

`EMPTY | PROMPT | SCORING | FEEDBACK | SUMMARY`.

### Contract assertions (testable)

| ID | Given | When | Then |
|----|-------|------|------|
| C1 | deck has due cards | view mounts | queue = due cards sorted overdue-desc then efactor-asc; first card shown in PROMPT (recall) with hidden German |
| C2 | a card in PROMPT | record completes | `usePronunciationAttempt.score(card.front, blob, card.id)` called; mic `busy` while `processing` |
| C3 | `result` set | — | `PronunciationFeedback` shown with the result and (optional) tip; German revealed |
| C4 | FEEDBACK | tap **Next** | `reviewCard(card.id, result.quality)` called exactly once; result pushed; index advances |
| C5 | FEEDBACK | tap **Try again** | `reviewCard` **not** called; PROMPT re-shown for same card |
| C6 | last card in FEEDBACK | tap **Next** | `SpeakingResults` shown with accumulated results |
| C7 | deck has no due cards | view mounts/reached | EMPTY screen with back-to-decks action; `reviewCard` never called |
| C8 | any state | tap **Exit** | navigates to `/flashcards`; previously committed cards keep updated schedules |
| C9 | phrase card with multi-line back | PROMPT | prompt shows first line (meaning) only |

## Entry point: `DeckList` Speak button

| ID | Given | When | Then |
|----|-------|------|------|
| D1 | deck with due count > 0 | render | Speak button enabled |
| D2 | deck with due count == 0 | render | Speak button disabled |
| D3 | Speak button enabled | click | router push to `flashcard-speak` with that `deckId` |
