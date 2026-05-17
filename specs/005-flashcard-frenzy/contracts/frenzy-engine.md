# Contract: Frenzy Engine

**Module**: `src/services/frenzyEngine.ts`

## Card Selection

### `selectCardsForFrenzy(options: CardSelectionOptions): string[]`

Returns an ordered list of card IDs for a frenzy session.

```typescript
interface CardSelectionOptions {
  deckIds: string[]
  cards: Map<string, Flashcard>
  maxCards: number
}
```

**Selection logic**:
1. Collect all cards belonging to `deckIds`
2. Partition into due cards and non-due cards
3. Sort due cards by: overdue duration desc, then efactor asc
4. If due cards < maxCards, fill remaining slots with non-due cards (sorted by nearest due date)
5. Return the first `maxCards` card IDs in priority order

### `generateDistractors(correctCard: Flashcard, pool: Flashcard[], count: number): string[]`

Returns `count` distractor answers (back text) from the card pool. Prefers cards with the same source type or similar word length. Never includes the correct answer.

## Scoring

### `calculatePoints(isCorrect: boolean, responseTimeMs: number, comboMultiplier: number, timerDuration: number): number`

```
if !isCorrect: return 0
basePoints = 100
timeBonus = responseTimeMs < 3000 ? 50 : 0
return (basePoints + timeBonus) * comboMultiplier
```

### `getComboMultiplier(streak: number): number`

```
if streak >= 10: return 4
if streak >= 5: return 3
if streak >= 3: return 2
return 1
```

### `deriveQuality(isCorrect: boolean, responseTimeMs: number, timerDurationMs: number): number`

Maps frenzy result to SM-2 quality rating:
- Correct + fast (< 30% of timer): 5 ("easy")
- Correct + normal (30-80% of timer): 4 ("good")
- Correct + slow (> 80% of timer): 3 ("hard")
- Incorrect or timed out: 0 ("again")

## Answer Checking

### `checkFrenzyAnswer(userAnswer: string, correctAnswer: string): boolean`

Case-insensitive, trimmed comparison. Strips leading/trailing punctuation. Matches the normalization logic used in `exerciseEngine.checkAnswer()`.
