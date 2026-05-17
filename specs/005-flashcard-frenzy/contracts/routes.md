# Contract: Routes

**Module**: `src/router/index.ts`

## New Routes

### Frenzy Session

```typescript
{
  path: '/flashcards/frenzy',
  name: 'flashcard-frenzy',
  component: () => import('../views/FlashcardFrenzyView.vue'),
}
```

**Query parameters**:
- `deckIds` (optional): Comma-separated deck IDs to include. If omitted, shows deck selector.

**Examples**:
- `/flashcards/frenzy?deckIds=deck-123` — single-deck frenzy
- `/flashcards/frenzy?deckIds=deck-123,deck-456` — multi-deck frenzy
- `/flashcards/frenzy` — shows deck selector first

## Entry Points

### DeckList.vue
Each deck card gets a "Frenzy" button that navigates to `/flashcards/frenzy?deckIds={deckId}`.
Button is disabled when the deck has 0 due cards.

### FlashcardsView.vue
A "Frenzy All" button at the top navigates to `/flashcards/frenzy` (no deckIds — triggers deck selector).
Button is disabled when total due cards across all decks is 0.
