# Contract: Frenzy Store (Pinia)

**Module**: `src/stores/frenzy.ts`

## State

```typescript
interface FrenzyStoreState {
  activeSession: FrenzySession | null
  settings: FrenzySettings
  sessionHistory: FrenzySession[]  // completed/abandoned sessions
}
```

## Actions

### `startSession(deckIds: string[]): FrenzySession`
Create and activate a new frenzy session. Selects and orders cards using the frenzy engine. If an active session exists, marks it as abandoned first.

### `answerCard(userAnswer: string): FrenzyCardResult`
Submit an answer for the current card. Computes correctness, updates score/streak, advances to next card. Calls `flashcardStore.reviewCard()` to update SM-2 data.

### `expireCard(): FrenzyCardResult`
Handle timer expiration for the current card. Equivalent to an incorrect answer with `timedOut: true`.

### `endSession(): FrenzySession`
Mark the active session as completed (if all cards done) or abandoned (if ending early). Returns the final session state.

### `resumeSession(): FrenzySession | null`
Check for a persisted active session and return it. Returns null if no session to resume.

### `updateSettings(partial: Partial<FrenzySettings>): void`
Merge partial settings into current frenzy settings. Validates constraints (timer 3-30, size 1-50).

### `clearHistory(): void`
Remove all completed/abandoned sessions from history.

## Getters

### `currentCard: Flashcard | null`
The card currently being displayed, derived from `activeSession.cardOrder[activeSession.currentIndex]`.

### `progress: number`
Percentage of session completed (0-100).

### `isSessionActive: boolean`
Whether an active session exists and has cards remaining.

### `dueCardCount(deckIds: string[]): number`
Total due cards across the specified decks.

### `sessionSummary: object | null`
Computed summary of the active/last session: accuracy, bestStreak, totalScore, cardsReviewed, incorrectCards.
```

## Persistence

```typescript
persist: {
  serializer: mapSetSerializer,
  paths: ['activeSession', 'settings', 'sessionHistory'],
}
```
