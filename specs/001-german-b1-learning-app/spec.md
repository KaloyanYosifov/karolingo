# Feature Specification: German B1 Interactive Learning App

**Feature Branch**: `001-german-b1-learning-app`

**Created**: 2026-05-15

**Status**: Implemented

**Input**: User description: "Build an interactive German B1 learning application similar to Duolingo with sentence building, word matching, AI conversation teacher, and colloquial phrase learning"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sentence Building Exercises (Priority: P1)

As a German learner at B1 level, I want to be given an English sentence and build the correct German translation by arranging word tiles, so that I can practice sentence structure, vocabulary, and grammar in an interactive way.

The system presents an English sentence and provides a set of German word tiles (including some distractors). I arrange the tiles to form the correct German sentence. After submitting, the system shows whether my answer is correct, highlights errors, and displays the meaning of each German word used in the sentence. If I get stuck, I can request hints or suggestions.

**Why this priority**: Sentence building is the core interactive exercise that directly improves grammar, vocabulary, and sentence structure — the fundamental skills needed for B1 proficiency. This is the minimum viable feature that delivers learning value.

**Independent Test**: Can be fully tested by presenting a user with 5 English sentences, having them build German translations from word tiles, and verifying they receive correct/incorrect feedback with word meanings displayed.

**Acceptance Scenarios**:

1. **Given** I am on the exercise screen, **When** a new exercise loads, **Then** I see an English sentence and a set of German word tiles to arrange
2. **Given** I have arranged word tiles into a sentence, **When** I submit my answer, **Then** the system tells me if my answer is correct or incorrect
3. **Given** I submitted an incorrect answer, **When** I view the feedback, **Then** the system highlights which parts are wrong and shows the correct sentence
4. **Given** I am viewing any German word in an exercise, **When** I tap or hover on the word, **Then** I see its English meaning, grammatical role, and any relevant notes (e.g., gender, case)
5. **Given** I am stuck on an exercise, **When** I request a hint, **Then** the system reveals the next correct word or provides a grammatical tip without giving the full answer

---

### User Story 2 - AI Conversation Teacher (Priority: P2)

As a German learner, I want to have text-based conversations with an AI teacher powered by a local LLM, so that I can practice real German communication, ask grammar questions, and receive corrections and guidance from a patient teacher persona.

I open a conversation view and start chatting with the AI in German (or English when I need help). The AI acts as a supportive German teacher — it responds in German appropriate for my B1 level, corrects my mistakes, explains grammar rules, suggests better phrasing, and encourages me to express myself in German. The AI can switch between conversational practice and explicit teaching mode based on what I need.

**Why this priority**: Conversational practice with a teacher is the second most impactful feature for improving spoken/written German fluency and confidence. It complements structured exercises with free-form practice.

**Independent Test**: Can be tested by opening a conversation, sending 10 messages mixing German and English, and verifying the AI responds appropriately in German, corrects mistakes, and provides explanations when asked.

**Acceptance Scenarios**:

1. **Given** I open the conversation view, **When** I send a message in German, **Then** the AI responds in German at a B1-appropriate level
2. **Given** I make a grammatical or vocabulary error, **When** the AI responds, **Then** it gently corrects my mistake and explains the rule
3. **Given** I ask a grammar question in English, **When** the AI responds, **Then** it provides a clear explanation with German examples
4. **Given** I am having a conversation, **When** I struggle to express something, **Then** the AI offers suggestions and encourages me to try again in German
5. **Given** I start a new conversation, **When** I choose a topic or the AI suggests one, **Then** the conversation stays focused on that topic to build topical vocabulary

---

### User Story 3 - Word Matching Exercises (Priority: P3)

As a German learner, I want to match German words or phrases with their English equivalents, so that I can build vocabulary recognition quickly through a fast-paced, game-like interaction.

The system shows a set of German words/phrases on one side and English translations on the other. I match pairs by selecting one from each side. Correct matches are cleared from the board. The exercise tracks my speed and accuracy.

**Why this priority**: Matching exercises build vocabulary recognition speed and reinforce word meanings learned in sentence-building exercises. They provide variety in exercise types to keep learning engaging.

**Independent Test**: Can be tested by presenting 8 German-English word pairs, having the user match them, and verifying correct matches are acknowledged and incorrect attempts are flagged.

**Acceptance Scenarios**:

1. **Given** I start a matching exercise, **When** the exercise loads, **Then** I see German words/phrases on one side and English translations on the other in a randomized layout
2. **Given** I select a German word and its correct English match, **When** I confirm the pair, **Then** the pair is cleared from the board with positive feedback
3. **Given** I select an incorrect pair, **When** I confirm, **Then** the system indicates the mismatch and both items remain on the board
4. **Given** I complete all matches, **When** the exercise ends, **Then** I see my accuracy and time summary

---

### User Story 4 - Colloquial Phrases Library (Priority: P4)

As a German learner, I want to browse and practice commonly used colloquial German phrases and expressions, so that I can understand and use natural, everyday German that textbooks often skip.

The system provides a curated library of colloquial German phrases organized by situation (greetings, reactions, opinions, slang, idioms). Each phrase shows the German expression, literal translation, actual meaning, usage context, and an example sentence. Phrases from this library appear in sentence-building and matching exercises.

**Why this priority**: Colloquial phrases are essential for real-world German communication but are a specialized content area that builds on top of the core exercise mechanics.

**Independent Test**: Can be tested by browsing the phrase library, selecting a category, viewing phrase details, and verifying that phrases appear in exercises.

**Acceptance Scenarios**:

1. **Given** I open the phrases section, **When** it loads, **Then** I see categories of colloquial phrases organized by situation
2. **Given** I select a phrase, **When** I view its details, **Then** I see the German phrase, literal translation, actual meaning, usage context, and example sentence
3. **Given** I have browsed phrases in the library, **When** I do sentence-building or matching exercises, **Then** some exercises include colloquial phrases I have viewed

---

### User Story 5 - Variable Exercise Directions (Priority: P5)

As a German learner, I want exercises to vary their direction — sometimes translating English to German, sometimes German to English, and sometimes filling in missing words — so that I build both recognition and production skills.

The system randomly varies exercise formats: English-to-German translation, German-to-English translation, fill-in-the-blank (missing word in a German sentence), and word-order correction. This keeps sessions unpredictable and exercises different cognitive skills.

**Why this priority**: Variability in exercise direction is an enhancement that improves learning effectiveness but depends on the core exercise types being functional first.

**Independent Test**: Can be tested by completing a session of 20 exercises and verifying that at least 3 different exercise directions/formats appear.

**Acceptance Scenarios**:

1. **Given** I start a practice session, **When** exercises load, **Then** the direction and format vary between exercises
2. **Given** I am in a session, **When** I encounter a German-to-English exercise, **Then** I see a German sentence and must select or build the English translation
3. **Given** I am in a session, **When** I encounter a fill-in-the-blank exercise, **Then** I see a German sentence with a missing word and must select the correct word from options

---

### User Story 6 - Free-Text Answer Input (Priority: P3)

As a German learner, I want to toggle between tile-based and free-text input when doing translation exercises, so that I can challenge myself to recall and type answers from memory rather than selecting from pre-arranged tiles.

The system provides a toggle button on every sentence-building exercise that switches between tile mode (arranging pre-given word tiles) and free-text mode (typing the translation freely). In free-text mode, my answer is first checked against the expected answer with an exact string comparison. If it does not match exactly, the answer is automatically sent to the LLM, which acts as a lenient examiner — accepting valid alternative word orders, minor spelling variants, or grammatically equivalent phrasings. The LLM's verdict and a brief explanation are shown below the standard feedback banner.

**Why this priority**: Free-text input forces active recall rather than recognition, which is significantly more effective for long-term retention. It also allows learners to express correct answers that differ from the stored expected string, which tile mode cannot accommodate.

**Independent Test**: Can be tested by switching to free-text mode, typing the exact expected answer (should pass instantly), then typing a valid but differently phrased translation (should trigger LLM check and return correct), and finally typing a clearly wrong answer (should trigger LLM check and return incorrect with explanation).

**Acceptance Scenarios**:

1. **Given** I am on a sentence-building exercise, **When** I click the mode toggle, **Then** the tile interface is replaced with a single-line text input and the toggle button reflects the active mode
2. **Given** I am in free-text mode, **When** I type an answer that exactly matches the expected translation and submit, **Then** feedback appears immediately without an LLM call
3. **Given** I am in free-text mode, **When** I type a valid but non-exact translation and submit, **Then** a spinner appears, the LLM is consulted, and the result is shown with a brief AI explanation
4. **Given** I am in free-text mode, **When** I type a clearly incorrect translation, **Then** the LLM confirms it is wrong and the explanation notes the key error
5. **Given** I toggle to free-text mode, **When** I navigate to the next exercise or reload the page, **Then** free-text mode remains active (preference is persisted)
6. **Given** the LLM is unavailable during a free-text check, **When** the call fails, **Then** the answer is marked incorrect, a fallback message is shown, and the session continues

---

### Edge Cases

- What happens when the local LLM is not running or unreachable? The app should display a clear message that the AI teacher is unavailable and allow the user to continue with non-AI exercises.
- What happens when the user submits an answer that is grammatically correct but differs from the expected answer? In tile mode the system accepts stored alternative translations; in free-text mode the answer is forwarded to the LLM which accepts valid alternative phrasings and returns a brief explanation of why it is correct.
- What happens when the user's German input to the AI contains significant errors making it incomprehensible? The AI should acknowledge difficulty understanding, ask for clarification, and suggest what the user might have meant.
- What happens when exercises run out for a session? The system should recycle previously incorrect exercises and introduce new content, never leaving the user with nothing to practice.
- What happens if the local LLM produces responses in the wrong language or at an inappropriate difficulty level? The system prompt should enforce B1-level German, and the UI should allow the user to flag unhelpful responses.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST present sentence-building exercises where users arrange German word tiles to translate English sentences
- **FR-002**: System MUST display the English meaning, grammatical role, and relevant notes for each German word when the user interacts with it (tap/hover)
- **FR-003**: System MUST provide immediate feedback on exercise submissions, indicating correct/incorrect answers and highlighting specific errors
- **FR-004**: System MUST offer hint functionality that reveals partial information (next correct word or grammar tip) without giving the full answer
- **FR-005**: System MUST include word/phrase matching exercises pairing German with English equivalents
- **FR-006**: System MUST provide a text-based AI conversation interface powered by a local LLM that acts as a German teacher
- **FR-007**: The AI teacher MUST respond in B1-appropriate German, correct user mistakes, explain grammar rules, and suggest better phrasing
- **FR-008**: System MUST include a browsable library of colloquial German phrases organized by situation/category
- **FR-009**: Each colloquial phrase MUST display the German expression, literal translation, actual meaning, usage context, and an example sentence
- **FR-010**: System MUST vary exercise directions (English-to-German, German-to-English, fill-in-the-blank, word-order correction) within a session
- **FR-011**: System MUST accept valid alternative translations as correct, not only a single expected answer
- **FR-012**: System MUST provide suggestions/word options during sentence-building exercises to assist users who are stuck
- **FR-013**: System MUST gracefully handle the local LLM being unavailable, allowing non-AI exercises to continue
- **FR-014**: System MUST track and recycle exercises the user got wrong, prioritizing them in future sessions
- **FR-015**: System MUST provide distractor words in sentence-building exercises to increase challenge
- **FR-016**: System MUST provide a free-text input mode for sentence-building exercises, toggled per user preference, that accepts typed translations and uses exact-match first, falling back to LLM verification when the answer does not match exactly
- **FR-017**: When LLM answer verification is triggered, the system MUST display a loading indicator and, after the verdict, show the AI's brief explanation alongside the standard correct/incorrect feedback

### Key Entities

- **Exercise**: A single learning activity with a type (sentence-build, match, fill-blank), source language, target language, content, correct answer(s), and difficulty level
- **Word**: A German vocabulary item with its English meaning, grammatical properties (gender, case, part of speech), and usage frequency
- **Colloquial Phrase**: A German expression with literal translation, idiomatic meaning, usage context, example sentence, and category
- **Conversation**: A chat session between the user and AI teacher, containing a sequence of messages with timestamps and any corrections made
- **User Progress**: Tracks exercises completed, accuracy rates, words learned, phrases practiced, and areas needing review

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can complete a sentence-building exercise (read prompt, arrange tiles, submit, review feedback) in under 60 seconds on average
- **SC-002**: Users correctly identify the meaning of practiced words in matching exercises with at least 80% accuracy after 5 sessions
- **SC-003**: Users engage in AI conversation sessions averaging at least 10 message exchanges per session
- **SC-004**: The AI teacher correctly identifies and addresses user grammar mistakes in at least 90% of cases
- **SC-005**: Users can browse and find a specific colloquial phrase within 30 seconds
- **SC-006**: At least 3 different exercise formats appear in every 10-exercise session
- **SC-007**: Users report improved confidence in German sentence construction after 2 weeks of regular use
- **SC-008**: The system provides feedback on each exercise within 2 seconds of submission (exact-match path); LLM-verified answers receive feedback within 10 seconds
- **SC-009**: In free-text mode, valid alternative translations (different word order, minor spelling variants) are accepted as correct by the LLM verifier in at least 90% of cases

## Assumptions

- The user has a local LLM already installed and running on their machine (e.g., via Ollama, LM Studio, or similar), and the application connects to it via a local API endpoint
- The application targets a single user (the learner) — there is no multi-user or account system needed
- The user's current German level is approximately B1 (intermediate), and content is curated for this level
- The application runs locally as a desktop or web application — no cloud hosting is required
- Initial exercise content (sentences, vocabulary, phrases) will be seeded with a starter dataset; the system does not generate all content dynamically
- Internet connectivity is not required for core functionality (exercises), as all content and the LLM run locally
- The AI conversation feature uses text-based chat only — voice input/output is out of scope for the initial version
- The application supports a single language pair: German-English
