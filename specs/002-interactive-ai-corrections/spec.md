# Feature Specification: Interactive AI Corrections

**Feature Branch**: `002-interactive-ai-corrections`

**Created**: 2026-05-16

**Status**: Draft

**Input**: User description: "I want to support interactive learning. When entering free text I would like to be able to talk with the AI why my sentence is incorrect etc... I would also want to support suggestions and corrections directly on my text. Similar to what duolingo does with Call Max. Whenever you say something, it highlights the word or even the whole sentence and proposes the correction, the llm can continue to respond, but it should also return the errors and corrections. This is to enhance the learning aspect and correct properly"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Inline Error Highlighting on User Input (Priority: P1)

A learner types a German sentence in the chat input and sends it. The AI responds conversationally but also returns structured correction data. Each grammatical or vocabulary error in the learner's message is highlighted inline within the chat history — the learner can see exactly which word or phrase was wrong, with a visual indicator (underline, colour, or tooltip) showing the corrected form and a brief explanation.

**Why this priority**: This is the core value of the feature — real-time, in-context corrections make the learning loop immediate and actionable. Everything else builds on this.

**Independent Test**: Send a German sentence with deliberate errors (e.g. wrong article, incorrect verb conjugation). The message in the chat history should render with highlighted error spans and the AI reply should explain the errors.

**Acceptance Scenarios**:

1. **Given** the learner is on any chat view, **When** they send a message containing a grammatical error, **Then** the message bubble renders with one or more highlighted spans marking each error, and each span displays the correction on hover/tap.
2. **Given** the learner's message contains no errors, **When** the AI responds, **Then** no error highlights are shown and a positive confirmation is visible (e.g. a subtle "✓ No errors" indicator).
3. **Given** the AI's structured correction data arrives, **When** the message is rendered, **Then** each highlighted span shows: the erroneous original text, the suggested correction, and a short explanation of the rule violated.

---

### User Story 2 - Conversational Explanation of Errors (Priority: P2)

After seeing their highlighted errors, the learner wants to understand why a correction was made. They can click/tap an error highlight (or simply continue typing a follow-up question) and the AI continues the conversation, explaining the grammar rule, providing examples, and answering follow-up questions — all without leaving the chat.

**Why this priority**: Understanding *why* something is wrong is what turns correction into learning. The conversational layer makes this a dialogue rather than just a spell-checker.

**Independent Test**: Click an error highlight and ask "Why is this wrong?". The AI should respond with a contextual grammatical explanation.

**Acceptance Scenarios**:

1. **Given** an error highlight is visible, **When** the learner clicks/taps it, **Then** a quick-action appears (e.g. "Ask why?" button or pre-filled prompt) that sends a follow-up question about that specific error.
2. **Given** the learner types a free follow-up question about an error, **When** they send it, **Then** the AI responds in the same chat thread with a clear grammatical explanation relevant to the correction.
3. **Given** a multi-error message, **When** the learner asks about one specific error, **Then** the AI addresses that error specifically, not all errors at once.

---

### User Story 3 - One-Click Correction Application (Priority: P3)

After receiving a correction, the learner can accept a suggested correction with a single action. This inserts the corrected version of their message as a new message in the chat (clearly marked as "corrected"), so the conversation can continue with the fixed sentence and reinforce the correct form.

**Why this priority**: Actively using the correct form — rather than just reading it — deepens retention. One-click application lowers friction.

**Independent Test**: Click "Apply correction" on an error highlight. A new chat bubble labelled "Corrected" should appear containing the fully corrected sentence.

**Acceptance Scenarios**:

1. **Given** an error highlight is visible, **When** the learner clicks "Apply correction", **Then** a new message bubble is inserted in the chat showing the corrected full sentence, visually distinct from normal messages (e.g. labelled "✓ Corrected").
2. **Given** a message with multiple errors, **When** the learner clicks "Apply all corrections", **Then** a single corrected bubble is inserted containing all corrections applied simultaneously.
3. **Given** the learner applies a correction, **When** they subsequently send new messages, **Then** the AI treats the corrected form as the active context for the conversation.

---

### User Story 4 - Error Summary & Learning Recap (Priority: P4)

At any point during a session the learner can view a summary of all the errors they made in that chat session, grouped by error type (e.g. article errors, verb conjugation, word order). This helps them identify patterns in their mistakes and focus their further study.

**Why this priority**: Pattern recognition across a session provides metacognitive insight — the learner sees not just individual mistakes but recurring weaknesses.

**Independent Test**: After sending several messages with errors, open the error summary panel. It should list all errors grouped by type.

**Acceptance Scenarios**:

1. **Given** the learner has sent messages with corrections, **When** they open the session error summary, **Then** errors are grouped by category (grammar, vocabulary, word order, etc.) with counts and examples.
2. **Given** the session has no errors yet, **When** the learner opens the summary, **Then** a "No errors recorded yet" state is shown.

---

### Edge Cases

- What happens when the AI cannot determine corrections (e.g. ambiguous input, very short message like "Ja")? → No highlights shown; AI responds normally without a corrections panel.
- What happens if the LLM returns malformed correction data? → The message is displayed as plain text without highlights; no error is surfaced to the user.
- What happens when the user sends a very long message with many errors? → All errors are highlighted; if the list is long, the error summary collapses to show the first 5 with a "show all" control.
- What happens when the user sends a message in English (not German)? → A gentle prompt informs them that corrections apply to German input; the AI still responds conversationally.
- What happens when the LLM streaming response arrives before the corrections data? → The conversational reply renders progressively via streaming; error highlights render once the structured correction payload is fully received.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a learner sends a message in a chat view, the system MUST request both a conversational reply and structured correction data from the AI in a single interaction.
- **FR-002**: The system MUST render each identified error in the learner's message as an inline highlighted span within the chat bubble.
- **FR-003**: Each error span MUST display, on hover or tap, the original erroneous text, the suggested corrected form, and a brief explanation of the grammatical or vocabulary rule violated.
- **FR-004**: The AI conversational reply MUST stream progressively to the user while correction highlights are applied after the full response is received.
- **FR-005**: Messages with no detected errors MUST display a visual confirmation that the input was error-free.
- **FR-006**: The learner MUST be able to click/tap an error highlight to trigger a pre-filled follow-up question asking the AI to explain that specific error.
- **FR-007**: The learner MUST be able to apply a single correction or all corrections with one action, inserting a clearly labelled corrected message into the chat thread.
- **FR-008**: The system MUST maintain a per-session log of all errors and corrections for use in the error summary view.
- **FR-009**: The error summary MUST group recorded errors by type and display them in a dedicated panel accessible from the chat view.
- **FR-010**: If the AI returns no correction data or malformed correction data, the system MUST still display the conversational reply without error highlights and without surfacing an error to the user.
- **FR-011**: Correction highlights and the error summary MUST persist for the duration of the chat session; they need not persist across sessions.

### Key Entities

- **Message**: A single chat turn from the learner or the AI, carrying optional structured `corrections` payload alongside the text content.
- **Correction**: A single identified error attached to a message — contains `original` (the erroneous span), `corrected` (suggested fix), `explanation` (rule description), `category` (error type: grammar / vocabulary / word-order / spelling), and `startIndex` / `endIndex` offsets into the message text.
- **CorrectedMessage**: A synthesised message bubble representing the learner's input with all (or selected) corrections applied; visually distinct and labelled.
- **SessionErrorLog**: An ordered list of Correction objects accumulated across all learner messages in a single chat session, used to power the error summary.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Error highlights appear within 500 ms of the AI response completing (corrections are not shown mid-stream).
- **SC-002**: 95% of grammatically incorrect sentences receive at least one correction highlight in manual testing across a representative set of 50 B1-level sentences.
- **SC-003**: The one-click "Apply correction" action produces a correctly assembled corrected sentence in 100% of test cases.
- **SC-004**: Learners can reach the error summary within 2 taps/clicks from any active chat view.
- **SC-005**: When the AI returns no correction data, the chat remains fully functional with zero visible errors or broken states — verified across 20 edge-case inputs.
- **SC-006**: The feature introduces no regression in existing chat streaming behaviour — existing chat response latency remains within the 3-second start threshold defined in the project plan.

## Assumptions

- The existing LLM proxy at `/api/chat` will be extended to support a structured response format (corrections alongside the conversational text); the exact wire format is a planning detail, not a spec concern.
- The AI model in use (`good-MOE`) is capable of returning structured correction metadata when prompted appropriately; no model change is assumed.
- Corrections apply only to learner (user) messages, not to AI-generated messages.
- Inline highlights are a UI overlay on the existing chat message rendering — the underlying message text is not mutated.
- Error category taxonomy (grammar, vocabulary, word-order, spelling) is sufficient for B1-level learners; finer-grained categories are out of scope for v1.
- The error summary is session-scoped and stored in memory (not persisted to localStorage) for v1.
- The feature is built on top of the existing chat infrastructure in the German B1 learning app (Vue 3 SPA, Pinia stores, Bun proxy).
