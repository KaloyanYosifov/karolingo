# Feature Specification: Voice Input with Audio Transcription

**Feature Branch**: `003-voice-audio-input`

**Created**: 2026-05-16

**Status**: Draft

**Input**: User description: "I want to support talking to the agent. An audio button that accepts recording and allow me to speak to it. Then another agent will transcript the audio and pass it to the agent"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record and Send Voice Message (Priority: P1)

The learner taps a microphone button in the chat interface, speaks in German (or any language), and the system automatically transcribes the spoken words into text and populates the message input field. The learner can then confirm and send the transcribed text to the agent.

**Why this priority**: This is the core feature — without basic record-transcribe-send flow, nothing else is usable. It directly addresses the learner's need to practice spoken German without typing.

**Independent Test**: Can be fully tested by pressing record, speaking a sentence, stopping recording, and verifying the transcribed text appears in the chat input ready to send.

**Acceptance Scenarios**:

1. **Given** the chat page is open, **When** the user clicks the microphone button, **Then** recording starts and a visual indicator confirms the microphone is active
2. **Given** recording is active, **When** the user clicks stop (or the button again), **Then** the audio is sent for transcription and a loading state is shown
3. **Given** transcription completes, **When** the result is ready, **Then** the transcribed text is placed in the chat input field, ready for the user to review and send
4. **Given** transcription completes, **When** the user presses Send, **Then** the transcribed text is sent to the agent exactly as it would be if typed manually

---

### User Story 2 - Edit Transcript Before Sending (Priority: P2)

After the voice message is transcribed, the learner can read the text in the input field, correct any transcription errors, and then send the final version. The transcript is editable — it is not auto-sent.

**Why this priority**: Transcription is not perfect, especially for learners using non-native German. The ability to correct a transcription error before sending is essential for learning accuracy and avoiding incorrect content being stored in the mistake log.

**Independent Test**: Can be tested by speaking a word deliberately mispronounced or with background noise, verifying the imperfect transcript appears in the editable input, and confirming the user can modify it before sending.

**Acceptance Scenarios**:

1. **Given** the transcribed text is in the input field, **When** the user edits the text, **Then** the input behaves exactly like a normal typed message
2. **Given** the transcribed text is in the input field, **When** the user clears it and types something else, **Then** the original transcript is discarded and only the new text is sent

---

### User Story 3 - Visual and Error Feedback (Priority: P3)

The learner receives clear visual feedback throughout the voice input flow: a pulsing/animated indicator during recording, a spinner or progress state during transcription, and a clear error message if something goes wrong (microphone permission denied, transcription failure, etc.).

**Why this priority**: Without feedback states, the feature feels broken even when it works. This is polish, not core functionality — but important for trust in the feature.

**Independent Test**: Can be tested by denying microphone permission and verifying an informative error is shown, and by recording normally and verifying the loading state is visible during transcription.

**Acceptance Scenarios**:

1. **Given** the user clicks the microphone button for the first time, **When** the browser requests microphone permission and the user denies it, **Then** an error message explains that microphone access is required
2. **Given** recording has stopped, **When** transcription is in progress, **Then** the microphone button is disabled and a loading indicator is visible
3. **Given** transcription fails, **When** the error occurs, **Then** the input field is cleared, the button is re-enabled, and a brief error message is shown

---

### Edge Cases

- What happens when the user records silence or background noise only? (Transcription returns empty or garbage text — show an empty input, do not auto-send)
- What happens when the recording is extremely long (over 60 seconds)? (Recording stops automatically and proceeds to transcription)
- What happens when the user navigates away mid-recording? (Recording is stopped and discarded silently)
- What happens when the transcription service is unavailable? (Show an error, re-enable the button, do not lose any already-typed text in the input)
- What happens when the chat input already has text when recording starts? (Transcribed text is appended to or replaces the existing text — appended by default)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The chat interface MUST display a microphone button alongside the existing send button
- **FR-002**: The microphone button MUST start capturing audio from the device microphone when clicked
- **FR-003**: The microphone button MUST stop recording when clicked again (toggle behaviour)
- **FR-004**: Recording MUST stop automatically after 60 seconds maximum to prevent runaway recordings
- **FR-005**: Captured audio MUST be sent to a transcription service that converts speech to text
- **FR-006**: The transcribed text MUST be placed into the chat input field, editable by the user before sending
- **FR-007**: The transcription service MUST support German language audio as the primary use case
- **FR-008**: The chat input MUST remain disabled while transcription is in progress to prevent conflicting actions
- **FR-009**: A clear visual recording indicator MUST be shown while the microphone is active
- **FR-010**: A loading/progress indicator MUST be shown while transcription is in progress
- **FR-011**: If microphone access is denied by the user or the operating system, a descriptive error message MUST be displayed
- **FR-012**: If transcription fails, a descriptive error message MUST be displayed and the input MUST be re-enabled
- **FR-013**: The voice input feature MUST integrate seamlessly with the existing corrections system — transcribed and sent messages are corrected like any typed message
- **FR-014**: The microphone button MUST be disabled while the agent is generating a reply (same disabled state as the send button)

### Key Entities

- **AudioRecording**: A captured audio clip — has a duration, raw audio data, and a source language hint
- **Transcript**: The text result of transcription — has the transcribed text, a confidence indicator, and a reference to the originating recording

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A learner can speak a sentence and have it transcribed and ready to send within 5 seconds of stopping the recording
- **SC-002**: The microphone button is discoverable without instruction — 90% of users locate and use it successfully on first session
- **SC-003**: Transcription accuracy is sufficient for German B1 sentences — recognisable text is produced for clearly spoken input in a quiet environment
- **SC-004**: Zero silent failures — every error condition (permission denied, transcription failure, network issue) produces a visible, human-readable message
- **SC-005**: The voice flow does not disrupt existing chat functionality — typed messages, corrections, and agent replies continue to work identically after a voice-initiated message

## Assumptions

- The application runs in a modern browser with built-in audio recording support (all major browsers released after 2021)
- Users are on a device with a working microphone (desktop or laptop with built-in or USB mic)
- The transcription service is hosted server-side to avoid exposing API keys and to support local model options consistent with the existing LLM architecture
- German is the primary transcription language; auto-detect is acceptable as a fallback for mixed German/English input
- Mobile support is out of scope for this initial version
- The transcribed text is treated identically to typed text by all downstream systems (corrections, mistake log, agent context)
- Storing the raw audio files persistently is out of scope — only the transcript text needs to be retained
