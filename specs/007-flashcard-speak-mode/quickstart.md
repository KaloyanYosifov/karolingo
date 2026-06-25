# Quickstart: Flashcard Speak Mode

## Manual smoke test (end-to-end)

Prerequisite: the app is running and at least one deck (e.g. **Everyday Verbs**) has cards due for review.

1. Open `/flashcards`. Each deck with due cards shows an enabled **Speak** button (disabled when 0 due).
2. Click **Speak** on a deck with due cards → you land on `/flashcards/<deckId>/speak`.
3. The first card shows the **English** prompt; the German is hidden. A microphone control is visible.
4. Tap the mic, say the German answer, stop. A "Scoring…" state appears, then per-word feedback (clear/shaky/missed/wrong/variant), the transcript, an overall score, and the revealed German target.
5. (If tips enabled and there were trouble words) a short coaching tip appears beneath the feedback.
6. Tap **Try again** → the same card returns for another attempt; the schedule is unchanged.
7. Tap **Next** → the card's schedule advances from the score and the next due card appears.
8. After the last card, a **summary** shows average score and words to revisit.
9. Return to `/flashcards`; the deck's due count has dropped for cards you passed.
10. Verify the standalone speaking trainer (`/speaking`), normal flip review, and Frenzy still behave exactly as before.

## Automated verification

```bash
# Unit + component (Vitest)
bun run test:unit            # or the project's vitest command
# E2E (Playwright)
bun run test:e2e             # flashcards.spec.ts includes the speak flow
# Lint + types
bun run lint
bun run type-check
```

## Compliance matrix (FR/SC → verification)

| Requirement | Verification evidence |
|-------------|----------------------|
| FR-001 deck Speak entry, enabled only when due | DeckList test D1/D2; E2E step 1 |
| FR-002 due cards only, overdue→difficulty order | FlashcardSpeakView test C1 (queue order) |
| FR-003 English prompt, German hidden until attempt | C1; E2E step 3 |
| FR-004 record + evaluate against German answer | C2; composable score test |
| FR-005 per-word feedback + transcript + score + reveal | C3; E2E step 4 |
| FR-006 commit updates card SM-2, no parallel schedule | C4 (reviewCard called with quality); data-model write path |
| FR-007 retry no schedule write | C5 |
| FR-008 synonym acceptance + graceful fallback | composable synonym-upgrade + timeout-fallback tests (US2) |
| FR-009 tip when enabled, none when disabled | composable tip-gating tests (US3) |
| FR-010 session summary | C6; E2E step 8 |
| FR-011 early exit keeps committed updates | C8 |
| FR-012 errors visible, no schedule change | composable error-path test; C2 error branch |
| FR-013 existing flows unchanged | SpeakingView existing tests green; review/Frenzy tests green (regression) |
| SC-001 full session end-to-end | E2E flashcards speak flow |
| SC-002 committed card no longer due (passing) | E2E step 9; C4 |
| SC-003 synonym → passing grade | US2 synonym test |
| SC-004 no silent failures | FR-012 evidence |
| SC-005 no impact on existing flows | FR-013 evidence |
| SC-006 feedback within bounded wait | composable 8s time-box fallback test |
