# Feature Specification: Flashcard Frenzy

**Feature Branch**: `005-flashcard-frenzy`

**Created**: 2026-05-17

**Status**: Draft

**Input**: User description: "I want to have a flashcard frenzy similar to Duolingo. It should always correctly weight flash cards to show and to learn. Make sure the user learns correctly."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Launch and Play a Frenzy Session (Priority: P1)

A learner opens the Flashcard Frenzy mode and begins a fast-paced review session. Cards appear one at a time. The learner sees the front of a card (a German word or phrase) and must recall or select the correct answer before a timer runs out. After responding, they get immediate feedback (correct/incorrect with the right answer shown) and the next card appears. The session ends after all due cards are reviewed or the learner quits early.

**Why this priority**: This is the core loop — without a working frenzy session, no other feature matters. It delivers the primary value of rapid, engaging flashcard review.

**Independent Test**: Launch frenzy from the flashcards screen, complete a full session of 10+ cards, and verify each card shows feedback and the session ends with a summary.

**Acceptance Scenarios**:

1. **Given** a learner has at least one deck with due cards, **When** they tap "Start Frenzy", **Then** a timed session begins showing one card at a time with a countdown timer per card.
2. **Given** a card is displayed, **When** the learner submits a correct answer, **Then** the card is marked correct, positive feedback is shown, and the next card appears.
3. **Given** a card is displayed, **When** the learner submits an incorrect answer or the timer expires, **Then** the correct answer is displayed, the card is marked incorrect, and the next card appears.
4. **Given** a session is in progress, **When** the learner completes all cards or taps "End Session", **Then** a results summary screen shows accuracy, cards reviewed, and streak information.

---

### User Story 2 - Spaced Repetition Weighting Drives Card Selection (Priority: P1)

The system selects which cards to show during a frenzy session based on spaced repetition data. Cards that are overdue get highest priority. Cards the learner struggles with appear more frequently. Cards the learner knows well appear less often. The selection algorithm ensures the learner spends time where they need it most rather than reviewing cards they already know.

**Why this priority**: Correct weighting is what separates effective learning from random review. Without it, the frenzy mode would be fun but educationally ineffective.

**Independent Test**: Create a deck with cards at various repetition stages (new, overdue, mastered). Run a frenzy session and verify overdue/struggling cards appear before mastered ones.

**Acceptance Scenarios**:

1. **Given** a deck contains overdue cards and non-due cards, **When** a frenzy session starts, **Then** overdue cards are presented first.
2. **Given** a learner answers a card incorrectly, **When** subsequent sessions are generated, **Then** that card appears with higher priority (shorter interval, lower ease factor).
3. **Given** a learner answers a card correctly with "easy" confidence, **When** subsequent sessions are generated, **Then** that card's next review is scheduled further out.
4. **Given** a deck has more due cards than the session size, **When** a frenzy session starts, **Then** cards are ordered by overdue duration (most overdue first), then by lowest ease factor.

---

### User Story 3 - Streaks, Combos, and Session Scoring (Priority: P2)

As the learner answers cards correctly in sequence, they build a streak. Consecutive correct answers increase a combo multiplier that awards bonus points. The scoring system makes the session feel rewarding and game-like, motivating the learner to maintain focus and accuracy.

**Why this priority**: Gamification drives engagement and repeat usage. The frenzy mode should feel distinct from standard flashcard review through its energy and reward mechanics.

**Independent Test**: Play a frenzy session, get 5 correct answers in a row, and verify the streak counter increments and points increase with the combo multiplier.

**Acceptance Scenarios**:

1. **Given** a session is in progress, **When** the learner answers correctly, **Then** the streak counter increments by 1 and points are awarded.
2. **Given** the learner has a streak of 3+, **When** they answer correctly again, **Then** a combo multiplier is applied to the points earned (2x at 3, 3x at 5, 4x at 10).
3. **Given** the learner has an active streak, **When** they answer incorrectly, **Then** the streak resets to 0 and the combo multiplier resets to 1x.
4. **Given** a session ends, **When** the results screen appears, **Then** the total score, best streak, accuracy percentage, and cards reviewed are displayed.

---

### User Story 4 - Review Incorrect Cards at Session End (Priority: P2)

After a frenzy session ends, the learner can optionally review the cards they got wrong. This mini-review shows each missed card with the correct answer and an optional mnemonic or example sentence. The learner can mark cards as "got it" to dismiss them or "study later" to keep them prioritized.

**Why this priority**: Learning from mistakes is where the real retention happens. This feature closes the feedback loop and reinforces correct answers for cards the learner struggled with.

**Independent Test**: Complete a frenzy session with at least 2 incorrect answers, tap "Review Mistakes", and verify each incorrect card is shown with the correct answer.

**Acceptance Scenarios**:

1. **Given** a session ended with incorrect answers, **When** the results screen is shown, **Then** a "Review Mistakes" button appears.
2. **Given** the learner taps "Review Mistakes", **When** the review screen loads, **Then** each incorrect card is shown with the correct answer and an example sentence (if available).
3. **Given** the learner is reviewing mistakes, **When** they mark a card as "got it", **Then** the card is dismissed from the review list but its spaced repetition data is still updated as incorrect.

---

### User Story 5 - Frenzy Mode Across Multiple Decks (Priority: P3)

A learner can start a frenzy session that pulls due cards from multiple decks at once. They can select which decks to include before starting. This allows a mixed review session that covers vocabulary, grammar mistakes, and phrases together.

**Why this priority**: Multi-deck frenzy adds flexibility but is not essential for the core experience. Single-deck frenzy delivers the primary value.

**Independent Test**: Select 2+ decks, start a frenzy session, and verify cards from each selected deck appear in the session.

**Acceptance Scenarios**:

1. **Given** the learner has multiple decks with due cards, **When** they open frenzy setup, **Then** they can select one or more decks to include.
2. **Given** multiple decks are selected, **When** the frenzy session starts, **Then** cards from all selected decks are pooled and sorted by spaced repetition priority.
3. **Given** a multi-deck session ends, **When** results are shown, **Then** cards reviewed are grouped by source deck in the summary.

---

### Edge Cases

- What happens when a deck has no due cards? The system shows a message like "All caught up! No cards due for review" and suggests the learner revisit later or practice with non-due cards in a casual mode.
- What happens when the timer expires on a card? It counts as an incorrect answer, the correct answer is shown, and the spaced repetition data is updated accordingly.
- What happens if the learner closes the app mid-session? The session state is persisted. Cards already answered are saved with their results. The session can be resumed or abandoned on return.
- What happens when a card has no reverse side content? Cards without sufficient data for a question are skipped and flagged for the learner to complete in the deck editor.
- What happens if the learner has only 1-2 due cards? A minimum session of 1 card is allowed. The session runs with whatever cards are available.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present flashcards one at a time in a full-screen, distraction-free interface during a frenzy session.
- **FR-002**: System MUST display a per-card countdown timer that is visible to the learner throughout each card's display.
- **FR-003**: System MUST select and order cards for a frenzy session using the existing spaced repetition algorithm, prioritizing overdue cards and cards with low ease factors.
- **FR-004**: System MUST update each card's spaced repetition data (interval, repetition count, ease factor, due date) immediately after the learner responds.
- **FR-005**: System MUST support both recognition (multiple choice) and recall (typed input) answer modes for flashcards.
- **FR-006**: System MUST show immediate feedback after each card: correct/incorrect status and the right answer.
- **FR-007**: System MUST track and display the current streak count and combo multiplier during a session.
- **FR-008**: System MUST calculate and display a session score based on correct answers, streak bonuses, and combo multipliers.
- **FR-009**: System MUST display a results summary at the end of each session showing accuracy, cards reviewed, best streak, and total score.
- **FR-010**: System MUST allow the learner to review incorrect cards after a session ends.
- **FR-011**: System MUST persist session state so that interrupted sessions can be resumed.
- **FR-012**: System MUST allow the learner to select one or more decks before starting a frenzy session.
- **FR-013**: System MUST prevent showing cards that lack sufficient content for a meaningful question.
- **FR-014**: System MUST provide a configurable timer duration (default: 10 seconds per card).

### Key Entities

- **FrenzySession**: Represents a single frenzy play-through. Contains the list of cards to review, current position, score, streak, start/end times, and completion status.
- **FrenzyCardResult**: The outcome of a single card within a session. Links a flashcard to the learner's response, correctness, time taken, and points earned.
- **FrenzySettings**: User preferences for frenzy mode — timer duration, answer mode (recognition vs. recall), session size, and selected decks.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Learners can complete a full frenzy session (10+ cards) in under 3 minutes, keeping the experience fast-paced.
- **SC-002**: Cards the learner answers incorrectly appear in review within the next 2 sessions, confirming spaced repetition weighting is working.
- **SC-003**: Learners who use frenzy mode 3+ times per week show a measurable increase in correct-answer rate over a 2-week period.
- **SC-004**: 80% of learners who start a frenzy session complete it rather than quitting early, indicating the session length and difficulty feel right.
- **SC-005**: Average response time per card stays under the configured timer duration for at least 70% of cards in a session, confirming timer settings are appropriate.
- **SC-006**: Learners can launch a frenzy session within 2 taps from the main screen.

## Assumptions

- The existing SM-2 spaced repetition algorithm and flashcard data model will be reused and extended, not replaced.
- Flashcard decks already contain sufficient content (front/back text) for the majority of cards to be usable in frenzy mode.
- The timer duration default of 10 seconds per card is appropriate for B1-level German vocabulary; this can be adjusted based on user testing.
- Audio pronunciation is out of scope for this feature; frenzy mode is text-based.
- The frenzy mode is available offline since flashcard data is persisted locally via Pinia.
- Session history and scores are stored locally; cross-device sync is out of scope.
