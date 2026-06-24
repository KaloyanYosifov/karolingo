# Feature Specification: Read-Aloud Speaking Trainer

**Feature Branch**: `006-speaking-trainer`

**Created**: 2026-06-24

**Status**: Draft

**Input**: User description: "Read-Aloud Speaking Trainer — a speaking-practice mode giving B1 German learners per-word pronunciation feedback by reading German aloud." Full approved design: `docs/specs/2026-06-24-speaking-trainer-design.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a line aloud and get per-word feedback (Priority: P1)

A learner opens the Speaking mode, is shown a short German line drawn from the existing practice content, reads it aloud, and immediately sees feedback that marks each word of the target as clearly spoken, unclear, mispronounced, or missed — alongside the text the system actually heard and an overall score for the attempt. The learner can retry the same line or move to the next one.

**Why this priority**: This is the core value and a complete MVP on its own. Without it, there is no speaking practice. Everything else (scheduling, model audio, coaching) builds on this single loop.

**Independent Test**: Open Speaking mode, read one displayed line aloud, and confirm that per-word feedback, the recognized transcript, and an overall score appear, with the ability to retry or advance.

**Acceptance Scenarios**:

1. **Given** a target German line is shown, **When** the learner records themselves reading it accurately and clearly, **Then** every target word is marked as clearly spoken and the overall score is high.
2. **Given** a target German line is shown, **When** the learner omits a word, **Then** that word is marked as missed and the score reflects the gap.
3. **Given** a target German line is shown, **When** the learner says a different/incorrect word in its place, **Then** that word is marked as mispronounced/incorrect and the recognized transcript shows what was heard.
4. **Given** the learner has just received feedback, **When** they choose to retry, **Then** they can re-record the same line and receive fresh feedback.
5. **Given** a recording fails to transcribe or microphone permission is denied, **When** the learner attempts to record, **Then** a clear, recoverable error message is shown and they can try again.

---

### User Story 2 - Practice a full session and revisit weak items over time (Priority: P2)

A learner starts a Speaking session of several lines, works through them one by one, and at the end sees a session summary (average score, the words they struggled with most, and which lines to revisit). Lines the learner read poorly resurface in later sessions sooner than lines they read well, so practice concentrates on weak spots. The home screen shows how many speaking items are due.

**Why this priority**: Turns a one-off drill into a retention loop. High value, but depends on US1 existing first.

**Independent Test**: Complete a session of multiple lines, confirm a summary appears with average score and trouble words, and confirm that a poorly-read line becomes due again sooner than a well-read line.

**Acceptance Scenarios**:

1. **Given** a session of N lines, **When** the learner finishes the last line, **Then** a summary shows the average score, trouble words, and items to revisit.
2. **Given** a line was read poorly, **When** the learner returns later, **Then** that line is prioritized for review ahead of lines read well.
3. **Given** speaking items are due for review, **When** the learner views the home screen, **Then** a count of due speaking items is displayed with a way to start practice.

---

### User Story 3 - Hear a model, practice from memory, and get a coaching tip (Priority: P3)

To deepen practice, the learner can hear a model pronunciation of the target line before attempting it, can switch to a recall mode where only an English prompt is shown and the German is hidden until after the attempt, and can read a short tip pointing out which sounds to work on based on the attempt.

**Why this priority**: Enhancements that improve practice quality but are not required for the core loop. Each degrades gracefully when unavailable (e.g., no model voice on the device).

**Independent Test**: With model audio available, play the target line, complete a recall-mode attempt, and confirm a short coaching tip referencing specific sounds appears after feedback.

**Acceptance Scenarios**:

1. **Given** a target line in shadowing mode, **When** the learner requests to hear it, **Then** a spoken model of the line plays (and the control is hidden when no suitable voice is available).
2. **Given** recall mode is selected, **When** a line is presented, **Then** only the English prompt is shown until the learner completes the attempt, after which the German is revealed alongside feedback.
3. **Given** an attempt with unclear words, **When** feedback is shown, **Then** a short coaching tip names the likely problem sounds.

---

### Edge Cases

- **Silence / no speech**: Recording contains no recognizable speech → all target words are marked missed and the learner is invited to retry rather than shown a misleading score.
- **Extra words**: Learner adds words not in the target → extras are surfaced without penalizing recognized target words as missing.
- **Equivalent spellings**: Differences like `ß`/`ss` and umlaut digraphs (`ü`/`ue`) are treated as the same word, not as errors.
- **Very long recording**: Recording auto-stops at the existing maximum duration and still produces feedback.
- **No model voice on device**: The "hear it" control is hidden; the rest of the flow works unchanged.
- **Empty content pool**: If no practice lines are available, the learner is told there is nothing to practice rather than entering an empty session.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present the learner with German target lines sourced from the app's existing practice sentences and colloquial phrases, with no new content authoring required.
- **FR-002**: System MUST let the learner record themselves reading the displayed target line aloud, reusing the existing voice-recording interaction and its error/permission states.
- **FR-003**: System MUST transcribe the recording and determine, for each word of the target, whether it was clearly spoken, spoken unclearly, mispronounced/substituted, or missed.
- **FR-004**: System MUST show the learner the recognized transcript (what was heard) alongside the per-word feedback.
- **FR-005**: System MUST produce an overall attempt score (0–100) that combines how completely the target words were recognized with how clearly they were recognized.
- **FR-006**: System MUST treat orthographic equivalents (`ß`/`ss`, umlaut digraphs) and differing punctuation/casing as matches, not errors.
- **FR-007**: Users MUST be able to retry the current line or advance to the next line after seeing feedback.
- **FR-008**: System MUST organize practice into sessions of a configurable number of lines and show a session summary on completion (average score, trouble words, items to revisit).
- **FR-009**: System MUST schedule each practiced line for future review using the app's existing spaced-repetition method, so weaker attempts resurface sooner than stronger ones.
- **FR-010**: System MUST prioritize due and previously weak lines when assembling a session.
- **FR-011**: System MUST display, on the home screen, the number of speaking items currently due with an entry point to start practice.
- **FR-012**: System MUST persist speaking progress and history across sessions, consistent with how the app persists other learner data.
- **FR-013**: System MUST offer a shadowing mode (German target shown) and a recall mode (English prompt shown, German hidden until after the attempt).
- **FR-014**: System SHOULD let the learner hear a spoken model of the target line, and MUST hide this option when no suitable voice is available on the device.
- **FR-015**: System SHOULD present a short coaching tip identifying likely problem sounds after an attempt, and this MUST be gated by a learner-controllable setting.
- **FR-016**: System MUST clearly communicate that the score reflects whether a speech-recognition model understood the learner (intelligibility and clarity), not a formal accent/phoneme grade.
- **FR-017**: System MUST handle transcription failures, denied microphone permission, and empty recordings gracefully with recoverable messaging.

### Key Entities *(include if feature involves data)*

- **Speaking Item**: A single practice line — its German target text, optional English prompt, and which content source it came from (sentence or phrase).
- **Pronunciation Result**: The outcome of one attempt — the target, the recognized transcript, the per-word verdicts, the intelligibility/clarity/overall scores, and the trouble words.
- **Speaking Session**: An ordered set of items being practiced, the current position, the accumulated results, and status (active/completed/abandoned).
- **Pronunciation Mastery**: Per-item review state used for scheduling (review interval, repetition count, ease, due date, last score).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After finishing speaking a line, the learner sees per-word feedback and an overall score within 5 seconds under normal conditions.
- **SC-002**: For a perfectly and clearly read line, 100% of target words are marked as clearly spoken; for a line with one omitted word, exactly that word is marked missed.
- **SC-003**: A learner can complete a full session of multiple lines and reach the summary without leaving the practice flow.
- **SC-004**: A line read poorly becomes due for review sooner than a line read well, verifiable by comparing their next-review timing.
- **SC-005**: The home screen accurately reflects the count of due speaking items before and after a practice session.
- **SC-006**: The feature degrades gracefully: with no device voice the practice loop still completes, and transcription/permission failures never leave the learner stuck.

## Assumptions

- The approved design document `docs/specs/2026-06-24-speaking-trainer-design.md` is the source of truth for implementation detail and phasing (P1 core; P2 model audio + coaching tip; P3 adaptive weighting).
- German is the only supported practice language for v1; free-response speaking and formal phoneme/accent scoring are out of scope.
- The existing on-device speech transcription capability can provide per-word confidence information; where it cannot, the system falls back to whole-line recognition without per-word clarity.
- Practice content already exists in the app (sentences and colloquial phrases); this feature consumes it rather than creating new content.
- Spoken-model playback relies on a voice being available on the learner's device and is therefore optional.
- The existing data-persistence approach used by other learner features is reused for speaking progress.
