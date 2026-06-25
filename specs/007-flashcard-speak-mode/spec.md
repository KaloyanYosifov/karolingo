# Feature Specification: Flashcard Speak Mode

**Feature Branch**: `007-flashcard-speak-mode`

**Created**: 2026-06-25

**Status**: Implemented

**Input**: User description: "A per-deck Speak review mode where the learner reviews a deck's due flashcards by speaking the German answer aloud, in recall direction (English prompt shown, German produced and pronounced). The pronunciation score auto-grades the card into its existing spaced-repetition schedule. Valid German synonyms are accepted and a short coaching tip is offered. Approved design: docs/specs/2026-06-25-flashcard-speak-mode-design.md"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Speak a deck's due cards and have them auto-graded (Priority: P1)

A learner opens a flashcard deck that has cards due for review and starts a Speak session. For each due card, the learner sees the English prompt, taps the microphone, and says the German answer aloud. The system listens, shows per-word feedback (which words were clear, shaky, missed, or wrong) plus an overall score, and reveals the German target. The learner taps Next; the card's review schedule advances automatically based on the score. The session ends when all due cards have been spoken, showing a summary.

**Why this priority**: This is the core loop — without speaking a card and having the result drive its schedule, the feature delivers nothing. It is the entire value: practicing production and pronunciation of vocabulary the learner is already revising, with no extra grading effort.

**Independent Test**: From a deck with at least one due card, launch Speak mode, speak one card, confirm per-word feedback and a score appear, tap Next, and verify the card is no longer due and the session advances. Fully testable on its own and delivers the primary value.

**Acceptance Scenarios**:

1. **Given** a deck with due cards, **When** the learner launches Speak mode, **Then** the first due card is presented with its English prompt and a microphone control, and the German answer is hidden.
2. **Given** a card is presented, **When** the learner records an answer and recording stops, **Then** the answer is scored and per-word feedback, the recognized transcript, and an overall score are shown alongside the now-revealed German target.
3. **Given** feedback is shown for a card, **When** the learner taps Next, **Then** the card's spaced-repetition schedule is updated from the score and the next due card is presented.
4. **Given** the last due card has been answered, **When** the learner taps Next, **Then** a session summary (average score and words to revisit) is shown.
5. **Given** an active session, **When** the learner exits early, **Then** they return to the deck list and cards already answered keep their updated schedule.

---

### User Story 2 - Valid synonyms are accepted, not penalized (Priority: P2)

A learner, prompted in English, says a correct German word that differs from the card's exact answer (a valid synonym or variant). The system recognizes the alternative as acceptable so the learner is not marked wrong or unfairly down-scored for producing correct German.

**Why this priority**: Recall direction invites alternative correct answers. Without synonym acceptance, correct production would tank the card's schedule and frustrate the learner. It materially improves fairness but the core loop works without it.

**Independent Test**: Speak a known valid synonym for a card's answer and confirm the differing word is treated as acceptable and the overall score reflects acceptance rather than a wrong word.

**Acceptance Scenarios**:

1. **Given** the learner speaks a valid German synonym for the target word, **When** the attempt is scored, **Then** the differing word is marked as an accepted variant rather than wrong, and the overall score and resulting grade reflect that acceptance.
2. **Given** synonym checking is unavailable or slow, **When** scoring completes, **Then** feedback is still shown without stalling, falling back to exact-word scoring.

---

### User Story 3 - Short coaching tip and retry (Priority: P3)

After an attempt with trouble words, the learner sees a brief coaching note about likely pronunciation issues and can retry the same card before committing to the grade.

**Why this priority**: Coaching and retry deepen the learning value but are enhancements; the loop is complete without them.

**Independent Test**: Speak a card poorly, confirm a short tip appears (when tips are enabled), tap Try Again, re-speak, and confirm only the committed (Next) attempt updates the schedule.

**Acceptance Scenarios**:

1. **Given** an attempt produced trouble words and coaching tips are enabled, **When** feedback is shown, **Then** a short tip about likely sound issues appears beneath the per-word feedback.
2. **Given** feedback is shown, **When** the learner taps Try Again, **Then** the card is re-presented for another attempt and the schedule is not changed.
3. **Given** coaching tips are disabled in settings, **When** feedback is shown, **Then** no tip is displayed.

---

### Edge Cases

- **No due cards in the deck**: Speak mode is not launchable for that deck (entry disabled), and if reached directly, an empty-state screen offers a way back to the deck list.
- **Microphone permission denied or recording fails**: a visible, human-readable error is shown and the learner can retry; no schedule change occurs.
- **Scoring fails (transcription error)**: a visible error is shown and the learner can retry the card; no schedule change occurs.
- **Empty or silent recording**: produces a low/zero score with feedback indicating nothing was recognized; only committed via Next like any other attempt.
- **Multi-line answer text** (phrase cards whose back has a meaning plus example): the prompt shows only the concise meaning, not the full multi-line text.
- **Retry then Next**: only the final committed attempt updates the schedule; intermediate retries never do.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The deck list MUST offer a Speak entry per deck, enabled only when that deck has cards due for review.
- **FR-002**: Speak mode MUST present only the deck's due cards, ordered most-overdue first and then by greatest difficulty, one card at a time.
- **FR-003**: For each card, the system MUST show the English prompt and keep the German answer hidden until after an attempt is scored.
- **FR-004**: The learner MUST be able to record a spoken answer and have it evaluated against the card's German answer.
- **FR-005**: After scoring, the system MUST display per-word feedback (clear / shaky / missed / wrong / accepted-variant), the recognized transcript, and an overall score, and MUST reveal the German answer.
- **FR-006**: On committing an attempt (Next), the system MUST update that card's existing spaced-repetition schedule using a grade derived from the overall score, and MUST NOT create a separate or parallel schedule for speaking.
- **FR-007**: Retrying a card MUST allow another attempt without updating the card's schedule; only the committed attempt updates it.
- **FR-008**: The system MUST accept valid German synonyms/variants the learner produces so they are not scored as wrong, reusing the existing synonym-acceptance behavior; when that check is unavailable or slow, scoring MUST fall back to exact-word matching without stalling feedback.
- **FR-009**: When coaching tips are enabled and an attempt has trouble words, the system MUST show a short pronunciation coaching note; when disabled, it MUST NOT.
- **FR-010**: The system MUST show a session summary after the last due card, including average score and words to revisit.
- **FR-011**: The learner MUST be able to exit a session early and return to the deck list; cards already committed retain their updated schedules.
- **FR-012**: Every error condition (microphone permission, recording failure, scoring failure) MUST produce a visible, human-readable message and MUST NOT change any card's schedule.
- **FR-013**: The Speak mode MUST NOT alter the existing flip-and-self-grade review flow, the Frenzy flow, or the standalone speaking trainer.

### Key Entities *(include if feature involves data)*

- **Flashcard**: an existing card with a German answer (front) and an English/meaning prompt (back), plus its own spaced-repetition state (interval, repetition, ease, due date). Speak mode reads the due set and writes only the schedule via the existing review action. No new fields.
- **Speak attempt result**: the per-card outcome of one spoken attempt — per-word verdicts, recognized transcript, intelligibility/clarity/overall score, derived grade, and trouble words. Held in-session for feedback and the summary; not persisted beyond the card's schedule update.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A learner can complete a full Speak session over a deck's due cards end-to-end (launch → speak each card → summary) without leaving the flow.
- **SC-002**: Committing a spoken attempt updates the spoken card's review schedule, and the card is no longer counted as due immediately afterward for a passing score.
- **SC-003**: Speaking a valid synonym for a card's answer results in a passing grade rather than a failing one in at least the common synonym cases the existing acceptance check covers.
- **SC-004**: Every error path (permission denied, recording failure, scoring failure) results in a visible message and zero schedule changes — no silent failures.
- **SC-005**: Enabling or disabling Speak mode has no effect on the existing review, Frenzy, or speaking-trainer flows (they continue to pass their existing tests).
- **SC-006**: Feedback for an attempt is shown even when the optional synonym/tip assistance is unavailable, within a bounded wait rather than blocking indefinitely.

## Assumptions

- Speaking is in **recall** direction only (English prompt → spoken German); shadowing (read-aloud of shown German) remains the job of the standalone speaking trainer.
- Grading is **automatic** from the score; the learner does not manually self-grade in Speak mode, though they may retry before committing.
- The card's German answer is a suitable speaking target (single word or short phrase); existing decks (verbs, vocabulary, colloquial phrases, mistakes) satisfy this.
- The existing speaking pipeline (transcription with per-word confidence, the pure scorer, synonym acceptance, coaching tips, audio recording, and feedback presentation) is reused as-is; no transcription/scoring algorithm changes.
- The existing spaced-repetition algorithm and the card review action are reused unchanged; no new persistence, server endpoints, or data types are introduced.
- A cross-deck "Speak All" is out of scope for v1.
- German is the only target language for v1.
