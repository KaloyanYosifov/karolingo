# Quickstart: Flashcard Frenzy

**Feature**: 005-flashcard-frenzy | **Date**: 2026-05-17

## Prerequisites

- Node.js 18+ and Bun installed
- Project dependencies installed (`bun install`)
- At least one flashcard deck with 5+ cards (seed decks are auto-created on first launch)

## Start the App

```bash
bun run dev
```

Open `http://localhost:5173` in a browser.

## Walkthrough: Single-Deck Frenzy

1. Navigate to **Flashcards** from the sidebar/bottom nav.
2. Find a deck with due cards (look for the blue due-count badge).
3. Tap the **Frenzy** button on the deck card.
4. The frenzy session starts immediately:
   - A card appears with a countdown timer bar at the top.
   - The streak counter and score display in the top corners.
   - For recognition mode: tap one of the 4 answer choices.
   - For recall mode: type the answer and press Enter.
5. After each answer:
   - Green flash = correct. Streak increments. Points awarded.
   - Red flash = incorrect or timed out. Correct answer shown briefly. Streak resets.
6. After all cards are done, the **Results** screen shows:
   - Total score
   - Accuracy percentage
   - Best streak
   - Cards reviewed
7. If you got any wrong, tap **Review Mistakes** to see each missed card with the correct answer.
8. Tap **Done** to return to the flashcards screen.

## Walkthrough: Multi-Deck Frenzy

1. Navigate to **Flashcards**.
2. Tap the **Frenzy All** button at the top of the deck list.
3. Select which decks to include (all decks with due cards are pre-checked).
4. Tap **Start Frenzy** to begin a combined session.
5. The session pulls due cards from all selected decks, sorted by priority.
6. Results show cards grouped by source deck.

## Walkthrough: Adjusting Frenzy Settings

1. Before starting a frenzy session, tap the **gear icon** on the frenzy launch screen.
2. Adjust:
   - **Timer**: 3-30 seconds per card (default: 10s)
   - **Answer mode**: Auto (adapts), Recognition only, or Recall only
   - **Session size**: 1-50 cards (default: 20)
3. Settings persist across sessions.

## Verify Spaced Repetition Weighting

1. Create a test deck with 5 cards.
2. Review all 5 cards in a standard review (mark 2 as "Again", 3 as "Good").
3. Start a Frenzy session for that deck.
4. Verify: the 2 "Again" cards appear before the 3 "Good" cards.
5. Complete the frenzy. Start another session.
6. Verify: cards you got wrong in frenzy appear first in the next session.

## Verify Scoring

1. Start a frenzy with 10+ due cards.
2. Answer 3 correct in a row → combo multiplier should show **2x**.
3. Answer 2 more correct → combo should show **3x**.
4. Answer 1 wrong → streak should reset to 0, multiplier to **1x**.
5. Check the results screen shows the correct best streak and total score.

## Run Tests

```bash
bun run test:unit
```
