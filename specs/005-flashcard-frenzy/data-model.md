# Data Model: Flashcard Frenzy

**Feature**: 005-flashcard-frenzy | **Date**: 2026-05-17

## New Types

### FrenzySession

Represents an active or completed frenzy play-through.

| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique session ID (`frenzy-${timestamp}`) |
| deckIds | string[] | Deck IDs included in this session |
| cardOrder | string[] | Ordered list of card IDs to present (set at session start) |
| currentIndex | number | Index of the current card being shown (0-based) |
| results | FrenzyCardResult[] | Results for cards already answered |
| score | number | Running total score |
| streak | number | Current consecutive correct answers |
| bestStreak | number | Highest streak achieved in this session |
| comboMultiplier | number | Current multiplier (1, 2, 3, or 4) |
| settings | FrenzySettings | Settings snapshot used for this session |
| status | 'active' \| 'completed' \| 'abandoned' | Session lifecycle state |
| startedAt | string | ISO timestamp when session began |
| completedAt | string \| null | ISO timestamp when session ended |

### FrenzyCardResult

Outcome of a single card within a frenzy session.

| Field | Type | Description |
|-------|------|-------------|
| cardId | string | Reference to the Flashcard reviewed |
| userAnswer | string | What the learner typed or selected |
| correctAnswer | string | The correct answer (card's back text) |
| isCorrect | boolean | Whether the answer was correct |
| responseTimeMs | number | Milliseconds from card display to answer |
| timedOut | boolean | Whether the timer expired before answering |
| pointsEarned | number | Points awarded for this card (0 if incorrect) |
| quality | number | SM-2 quality rating derived from result (0, 3, 4, or 5) |

### FrenzySettings

User preferences for frenzy mode.

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| timerDuration | number | 10 | Seconds allowed per card |
| answerMode | 'auto' \| 'recognition' \| 'recall' | 'auto' | How answers are collected. 'auto' adapts based on card mastery. |
| sessionSize | number | 20 | Maximum cards per session (actual may be fewer if deck has fewer due cards) |
| selectedDeckIds | string[] | [] | Decks to pull cards from (empty = prompt user to select) |

## Existing Types (unchanged, referenced)

### Flashcard (existing)

Used as-is. The frenzy engine reads `dueDate`, `efactor`, `repetition`, `interval` for card selection and priority sorting. After each frenzy card result, `reviewCard()` in the flashcard store updates these fields via SM-2.

### FlashcardDeck (existing)

Used as-is. The `id` and `name` fields are referenced for deck selection UI and results grouping.

## Relationships

```
FlashcardDeck (existing)
  └── 1:N → Flashcard (existing)
                └── 1:N → FrenzyCardResult (new)

FrenzySession (new)
  ├── N:M → FlashcardDeck (via deckIds)
  ├── 1:N → FrenzyCardResult (via results[])
  └── 1:1 → FrenzySettings (embedded snapshot)
```

## State Transitions

### FrenzySession.status

```
[start] → active → completed
                  → abandoned
```

- `active`: Session is in progress. Cards are being presented.
- `completed`: All cards in `cardOrder` have been answered (or timed out). Session summary is shown.
- `abandoned`: User explicitly quit or started a new session while one was active.

## Validation Rules

- `timerDuration` must be between 3 and 30 seconds
- `sessionSize` must be between 1 and 50
- `selectedDeckIds` must reference existing deck IDs
- `cardOrder` must contain only IDs of cards that exist in `cards` Map
- `currentIndex` must be between 0 and `cardOrder.length`
- `comboMultiplier` must be one of: 1, 2, 3, 4
- `quality` derived from frenzy result: correct + fast (< 3s) = 5, correct + normal = 4, correct + slow (> 8s) = 3, incorrect/timeout = 0
