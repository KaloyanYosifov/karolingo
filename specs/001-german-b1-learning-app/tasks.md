# Tasks: German B1 Interactive Learning App

**Input**: Design documents from `specs/001-german-b1-learning-app/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: Included per Constitution Principle IV (Test-First, NON-NEGOTIABLE)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, scaffolding, and tooling configuration

- [X] T001 Scaffold Vue 3 project with `bun create vue@latest` — select TypeScript, Vue Router, Pinia, Vitest, ESLint, Prettier
- [X] T002 Install additional dependencies: `pinia-plugin-persistedstate`, `@mozilla/readability`, `linkedom` — run `bun add` and verify lockfile committed
- [X] T003 [P] Create TypeScript interfaces for all entities in src/types/index.ts (Word, Sentence, ColloquialPhrase, Flashcard, FlashcardDeck, Agent, AgentMemory, Message, MistakeEntry, ExerciseProgress, UserSettings) per data-model.md
- [X] T004 [P] Create Bun backend proxy entry point in server/index.ts with `Bun.serve()` on port 3001 and server/config.ts with LLM_BASE_URL and LLM_MODEL constants
- [X] T005 [P] Configure Vite dev proxy in vite.config.ts to forward `/api/*` to `http://localhost:3001`
- [X] T006 [P] Add `"server"` script to package.json: `bun run server/index.ts`
- [X] T007 [P] Create global CSS reset and base layout styles in src/assets/main.css
- [X] T008 Configure Vue Router in src/router/index.ts with all routes per contracts/ui-routes.md (HomeView, ExerciseView, ResultsView, ChatView, FlashcardsView, FlashcardReviewView, PhrasesView, ImportView, SettingsView)
- [X] T009 Create App.vue with persistent sidebar/bottom navigation (Home, Practice, Chat, Flashcards, Phrases, Import) and top bar with settings gear icon
- [X] T010 [P] Configure pinia-plugin-persistedstate in src/main.ts — register with Pinia instance, default storage: localStorage
- [X] T011 [P] Install and configure Playwright for e2e tests — `bun add -d @playwright/test` and create playwright.config.ts

**Checkpoint**: Project runs with `bun run dev` (frontend) and `bun run server` (backend). All routes navigate to empty view stubs. Pinia persistence works.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core services and stores that ALL user stories depend on

**CRITICAL**: No user story work can begin until this phase is complete

- [X] T012 Create LLM client service in src/services/llm.ts — implements `chatCompletion(messages, options)` with streaming via `fetch` to `/api/chat`, returns `AsyncIterable<string>` for streaming and `string` for non-streaming
- [X] T013 Create Bun proxy route handler for `/api/chat` in server/routes/chat.ts — forwards to `http://localhost:6003/v1/chat/completions`, handles streaming passthrough, returns 502 on unreachable, 504 on timeout (30s)
- [X] T014 [P] Create settings store in src/stores/settings.ts with `persist: true` — fields: exerciseSessionSize (default 10), reviewRatio (default 0.3), preferredCategories, activeAgentId
- [X] T015 [P] Create seed data file src/data/words.json with ~100 B1 German vocabulary items across 8 categories (daily-life, travel, work, food, health, opinions, shopping, social) per data-model.md Word interface
- [X] T016 [P] Create seed data file src/data/sentences.json with ~50 German-English sentence pairs with word IDs, distractors, grammarFocus, and difficulty per data-model.md Sentence interface
- [X] T017 [P] Create seed data file src/data/phrases.json with ~30 colloquial German phrases across categories (greetings, reactions, opinions, slang, idioms, filler-words) per data-model.md ColloquialPhrase interface
- [X] T018 Create exercise engine service in src/services/exerciseEngine.ts — functions: `selectExercises(settings, progress)` picks exercises by category/review priority, `generateSentenceBuild(sentence)` returns tiles + distractors, `checkAnswer(userAnswer, correctAnswers)` compares with alternatives, `scoreSession(results)` returns summary
- [X] T019 Create exercise store in src/stores/exercise.ts with `persist: true` — state: currentSession (active exercises), exerciseProgress (Map<exerciseId, ExerciseProgress>), sessionHistory — actions: startSession, submitAnswer, completeSession, getReviewItems
- [X] T020 Create HomeView.vue stub in src/views/HomeView.vue — displays "Start Practice" button, due flashcard count (from flashcard store), and progress summary (from exercise store)

### Tests for Phase 2

- [X] T021 [P] Unit test for LLM client in tests/unit/services/llm.test.ts — test streaming parsing, error handling for 502/504, non-streaming response parsing (mock fetch)
- [X] T022 [P] Unit test for exercise engine in tests/unit/services/exerciseEngine.test.ts — test exercise selection respects reviewRatio, distractor generation, answer checking with alternatives, session scoring
- [X] T023 [P] Unit test for exercise store in tests/unit/stores/exercise.test.ts — test startSession populates exercises, submitAnswer updates progress, completeSession computes summary, getReviewItems returns low-accuracy items

**Checkpoint**: Foundation ready — LLM proxy works (can test with `curl`), exercise engine selects and scores exercises from seed data, stores persist to localStorage. User story implementation can now begin.

---

## Phase 3: User Story 1 — Sentence Building Exercises (Priority: P1) MVP

**Goal**: Users can build German sentences from word tiles to translate English prompts, receive feedback, see word meanings, and get hints.

**Independent Test**: Present 5 English sentences, have user arrange German word tiles, verify correct/incorrect feedback with word meanings displayed.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T024 [P] [US1] Unit test for SentenceBuilder component in tests/unit/components/exercises/SentenceBuilder.test.ts — test: renders English prompt and German word tiles, tiles are draggable/clickable to arrange, submit triggers answer check, correct answer shows success, incorrect answer highlights errors and shows correct sentence
- [X] T025 [P] [US1] Unit test for WordTile component in tests/unit/components/common/WordTile.test.ts — test: displays German word, hover/click shows tooltip with English meaning + grammatical role + gender/case notes
- [X] T026 [P] [US1] Integration test for sentence build exercise flow in tests/integration/exercises/sentenceBuild.test.ts — test: full flow from exercise load → tile arrangement → submit → feedback → next exercise, verify progress is recorded in store

### Implementation for User Story 1

- [X] T027 [P] [US1] Create WordTile.vue component in src/components/common/WordTile.vue — displays German word, emits click/drag events, shows tooltip on hover with english, partOfSpeech, gender, and grammatical notes from Word data
- [X] T028 [P] [US1] Create FeedbackBanner.vue component in src/components/common/FeedbackBanner.vue — displays correct (green) or incorrect (red) state, shows correct answer on incorrect, shows word-by-word comparison highlighting errors
- [X] T029 [US1] Create SentenceBuilder.vue component in src/components/exercises/SentenceBuilder.vue — displays English prompt sentence at top, pool of German WordTiles below (shuffled, including distractors), drop zone / click-to-arrange area for building answer, submit button, uses exerciseEngine.checkAnswer on submit, emits result
- [X] T030 [US1] Create hint composable in src/composables/useHint.ts — `useHint(correctWords, userWords)` returns next correct word position or grammar tip, limits hints to 3 per exercise
- [X] T031 [US1] Create ExerciseView.vue in src/views/ExerciseView.vue — renders SentenceBuilder for sentence-build type exercises, manages exercise queue from exercise store, shows progress bar (X/total), handles submit → feedback → next flow, shows hint button that calls useHint
- [X] T032 [US1] Create ResultsView.vue in src/views/ResultsView.vue — displays session score (correct/total), list of mistakes with correct answers, "Review Mistakes" and "New Session" buttons, reads completed session data from exercise store
- [X] T033 [US1] Update HomeView.vue in src/views/HomeView.vue — wire "Start Practice" button to call exercise store startSession and navigate to /exercises, display total exercises completed and accuracy from exercise store

**Checkpoint**: User Story 1 fully functional. User can start a session, build German sentences from word tiles, see meanings on hover, get hints, receive feedback, and view results. Progress persists across refreshes.

---

## Phase 4: User Story 2 — AI Conversation Teacher (Priority: P2)

**Goal**: Users chat with AI teacher agents (distinct personas, separate memory), receive corrections, grammar explanations, and practice German conversation.

**Independent Test**: Open conversation, send 10 messages, verify AI responds in B1 German, corrects mistakes, and provides explanations.

### Tests for User Story 2

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T034 [P] [US2] Unit test for chat store in tests/unit/stores/chat.test.ts — test: createAgent persists agent, sendMessage appends to correct agent history, sliding window trims at 40 messages and creates summary request, switchAgent changes active agent, clearAgentMemory resets history but keeps persona, mistake log tracks entries by agent
- [X] T035 [P] [US2] Unit test for ChatMessage component in tests/unit/components/chat/ChatMessage.test.ts — test: renders user and assistant messages with different styles, displays timestamp, renders markdown in assistant messages
- [X] T036 [P] [US2] Integration test for chat conversation flow in tests/integration/chat/conversation.test.ts — test: select agent → send message → receive streaming response → correction detected → mistake logged → switch agent → verify separate history

### Implementation for User Story 2

- [X] T037 [P] [US2] Create chat store in src/stores/chat.ts with `persist: true` — state: agents (Map<agentId, Agent>), agentMemories (Map<agentId, AgentMemory>), activeAgentId — actions: createAgent, deleteAgent, sendMessage (calls LLM with persona + summary + history + mistake context), summarizeHistory (calls LLM to compress old messages), addMistake, getAgentMistakes, clearAgentMemory — seed 2 default agents: "Herr Streng" (strict grammar teacher) and "Freundin Lisa" (casual conversation partner)
- [X] T038 [P] [US2] Create ChatMessage.vue component in src/components/chat/ChatMessage.vue — renders message bubble (user: right-aligned, assistant: left-aligned), shows timestamp, renders assistant messages with basic markdown
- [X] T039 [P] [US2] Create ChatInput.vue component in src/components/chat/ChatInput.vue — text input with send button, auto-resizing textarea, sends on Enter (Shift+Enter for newline), disabled state while waiting for response
- [X] T040 [P] [US2] Create AgentSelector.vue component in src/components/chat/AgentSelector.vue — displays agent cards in a row/grid, shows agent name + avatar + brief persona description, click to select, shows active indicator
- [X] T041 [P] [US2] Create AgentCard.vue component in src/components/chat/AgentCard.vue — displays agent avatar, name, persona summary, message count, delete button (non-default agents only)
- [X] T042 [US2] Create ChatView.vue in src/views/ChatView.vue — agent selector at top, scrollable message list in middle, chat input at bottom, streaming response display (token by token), auto-scroll on new messages, shows "AI unavailable" banner if LLM unreachable (FR-013), route param `:agentId` selects agent
- [X] T043 [US2] Create system prompts for default agents — "Herr Streng": strict, corrects every error, explains grammar rules, speaks formal German, gives homework; "Freundin Lisa": casual, uses du-form, uses colloquial phrases, encouraging, focuses on fluency over perfection — store in src/data/agentPersonas.ts
- [X] T044 [US2] Implement mistake detection in chat store sendMessage — after receiving AI response, send a follow-up non-streaming LLM call with prompt "Extract any grammar/vocabulary corrections you made in your response as JSON" → parse → add to agent's mistakeLog

**Checkpoint**: User Story 2 fully functional. User can select between agents, chat with them, see streaming responses, receive corrections. Each agent has independent memory and mistake tracking. Switching agents shows separate histories.

---

## Phase 5: User Story 3 — Word Matching Exercises (Priority: P3)

**Goal**: Users match German words/phrases with English equivalents in a game-like interface.

**Independent Test**: Present 8 German-English word pairs, have user match them, verify correct matches clear and incorrect attempts are flagged.

### Tests for User Story 3

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T045 [P] [US3] Unit test for WordMatcher component in tests/unit/components/exercises/WordMatcher.test.ts — test: renders German column and English column in randomized order, selecting correct pair clears both with animation, selecting incorrect pair shakes and keeps both, all pairs matched shows completion state with accuracy and time
- [X] T046 [P] [US3] Integration test for matching exercise flow in tests/integration/exercises/matching.test.ts — test: start match exercise → select pairs → complete → results recorded in exercise store

### Implementation for User Story 3

- [X] T047 [P] [US3] Add `generateMatchExercise(words, count)` function to src/services/exerciseEngine.ts — selects `count` words, returns German column and English column in separately randomized orders
- [X] T048 [US3] Create WordMatcher.vue component in src/components/exercises/WordMatcher.vue — two columns (German left, English right), click a word on each side to attempt a match, correct pair animates out (fade/shrink), incorrect pair shakes and deselects, shows timer, completion triggers result emit with accuracy and time
- [X] T049 [US3] Update ExerciseView.vue in src/views/ExerciseView.vue — add rendering for `match` exercise type alongside existing sentence-build, pass word data from exercise store to WordMatcher component
- [X] T050 [US3] Add matching exercise type to exercise engine `selectExercises` in src/services/exerciseEngine.ts — include match exercises in session mix, update session scoring to handle match exercise results

**Checkpoint**: User Story 3 functional. Matching exercises appear in sessions alongside sentence-building. Users match German-English pairs with visual feedback.

---

## Phase 6: User Story 4 — Colloquial Phrases Library (Priority: P4)

**Goal**: Users browse and practice colloquial German phrases organized by category.

**Independent Test**: Browse phrase library, select a category, view phrase details, verify phrases appear in exercises.

### Tests for User Story 4

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T051 [P] [US4] Unit test for PhraseCard component in tests/unit/components/phrases/PhraseCard.test.ts — test: displays German phrase and category tag, click expands to show literal translation, meaning, usage context, and example
- [X] T052 [P] [US4] Unit test for phrase store in tests/unit/stores/phrases.test.ts — test: loads seed phrases, filterByCategory returns correct subset, bookmarkPhrase toggles bookmark, getBookmarked returns only bookmarked

### Implementation for User Story 4

- [X] T053 [P] [US4] Create phrase store in src/stores/phrases.ts with `persist: true` — state: phrases (loaded from seed + extracted + manual), bookmarks (Set<phraseId>), practiceHistory — actions: loadPhrases, filterByCategory, bookmarkPhrase, getBookmarked, addPhrase
- [X] T054 [P] [US4] Create CategoryList.vue component in src/components/phrases/CategoryList.vue — displays phrase categories as clickable chips/tabs (greetings, reactions, opinions, slang, idioms, filler-words), active category filter, "All" option
- [X] T055 [P] [US4] Create PhraseCard.vue component in src/components/phrases/PhraseCard.vue — compact view: German phrase + category tag + bookmark icon, expanded view: literal translation, meaning, usage context, example sentence + translation
- [X] T056 [US4] Create PhrasesView.vue in src/views/PhrasesView.vue — CategoryList filter at top, scrollable grid of PhraseCards below, search box to filter by text, bookmark filter toggle
- [X] T057 [US4] Integrate colloquial phrases into exercise engine in src/services/exerciseEngine.ts — add function `generatePhraseExercise(phrase)` that creates a sentence-build exercise from a phrase's example sentence, include bookmarked phrases in exercise session mix

**Checkpoint**: User Story 4 functional. Users browse phrases by category, bookmark favorites, see details. Bookmarked phrases appear in exercise sessions.

---

## Phase 7: User Story 5 — Variable Exercise Directions (Priority: P5)

**Goal**: Exercise sessions include varied formats — English-to-German, German-to-English, fill-in-the-blank, and word-order correction.

**Independent Test**: Complete 20 exercises and verify at least 3 different exercise directions/formats appear.

### Tests for User Story 5

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T058 [P] [US5] Unit test for FillBlank component in tests/unit/components/exercises/FillBlank.test.ts — test: displays German sentence with blank, shows word options, selecting correct word fills blank with success feedback, selecting wrong word shakes
- [X] T059 [P] [US5] Unit test for exercise direction variation in tests/unit/services/exerciseEngine.test.ts — test: selectExercises with session size 20 produces at least 3 different exerciseType values, German-to-English exercises swap prompt/answer languages

### Implementation for User Story 5

- [X] T060 [P] [US5] Add `generateFillBlank(sentence)` function to src/services/exerciseEngine.ts — removes one key word from German sentence, provides 4 options (1 correct + 3 distractors), returns sentence with blank position and options
- [X] T061 [P] [US5] Add `generateReverseExercise(sentence)` function to src/services/exerciseEngine.ts — swaps: shows German sentence as prompt, user builds/selects English translation
- [X] T062 [US5] Create FillBlank.vue component in src/components/exercises/FillBlank.vue — displays German sentence with a highlighted blank, 4 word option buttons below, selecting correct word fills the blank with success animation, selecting wrong word shows error, emits result
- [X] T063 [US5] Update ExerciseView.vue in src/views/ExerciseView.vue — add rendering for `fill-blank` and `reverse` exercise types, ExerciseCard wrapper that renders correct component based on exercise type
- [X] T064 [US5] Update `selectExercises` in src/services/exerciseEngine.ts — distribute exercise types across session: ~40% sentence-build, ~20% match, ~20% fill-blank, ~20% reverse, ensure at least 3 types per 10-exercise session

**Checkpoint**: User Story 5 functional. Sessions now vary between sentence-build, match, fill-blank, and reverse translation formats.

---

## Phase 8: Flashcards (Cross-cutting, supports US1-US5)

**Goal**: Auto-generated and manual flashcards with SM-2 spaced repetition.

**Independent Test**: Complete exercises with mistakes, verify flashcards auto-generated. Create manual card. Review due cards with SR scheduling.

### Tests for Phase 8

- [X] T065 [P] Unit test for SM-2 algorithm in tests/unit/services/spacedRepetition.test.ts — test: quality >= 3 increases interval, quality < 3 resets to interval 1, efactor never drops below 1.3, first correct gives interval 1 then 6, dueDate correctly calculated
- [X] T066 [P] Unit test for flashcard store in tests/unit/stores/flashcard.test.ts — test: createDeck, addCard, reviewCard updates SR metadata, getDueCards returns only cards with dueDate <= today, auto-generate card from mistake entry, deleteCard, deleteDeck cascades
- [X] T067 [P] Unit test for FlashcardView component in tests/unit/components/flashcards/FlashcardView.test.ts — test: shows front, click/space flips to back, 4 review buttons (Again/Hard/Good/Easy) appear after flip, clicking button triggers SR update and shows next card

### Implementation for Phase 8

- [X] T068 Create SM-2 implementation in src/services/spacedRepetition.ts — `sm2(card, quality)` function per research.md algorithm, `isDue(card)` helper, `getQualityFromButton(button)` mapping (Again=0, Hard=3, Good=4, Easy=5)
- [X] T069 Create flashcard store in src/stores/flashcard.ts with `persist: true` — state: decks (Map<deckId, FlashcardDeck>), cards (Map<cardId, Flashcard>) — actions: createDeck, deleteDeck, addCard, deleteCard, reviewCard (calls sm2), getDueCards(deckId), getDueCounts, autoGenerateFromMistake(mistakeEntry) creates card in "Mistakes" auto-deck, autoGenerateFromWord(word) creates card in "Vocabulary" auto-deck
- [X] T070 [P] Create FlashcardView.vue component in src/components/flashcards/FlashcardView.vue — card with flip animation (front/back), click or spacebar to flip, after flip shows 4 review buttons (Again, Hard, Good, Easy) styled with colors
- [X] T071 [P] Create DeckList.vue component in src/components/flashcards/DeckList.vue — lists all decks, shows deck name + card count + due count badge, click to open review, "Create Deck" button, delete button per deck
- [X] T072 [P] Create DeckEditor.vue component in src/components/flashcards/DeckEditor.vue — form to create/edit a deck (name, description), form to add manual cards (front, back), list of cards in deck with delete option
- [X] T073 Create FlashcardsView.vue in src/views/FlashcardsView.vue — DeckList on main view, "Create Deck" opens DeckEditor modal, due card count summary at top
- [X] T074 Create FlashcardReviewView.vue in src/views/FlashcardReviewView.vue — loads due cards for deck, renders FlashcardView one at a time, progress indicator (X/total), completion screen with review summary, navigates back to deck list when done
- [X] T075 Hook auto-generation into exercise flow in src/stores/exercise.ts — after submitAnswer with incorrect result, call flashcard store autoGenerateFromMistake with the incorrect exercise data
- [X] T076 Hook auto-generation into chat flow in src/stores/chat.ts — after addMistake is called, call flashcard store autoGenerateFromMistake with the mistake entry
- [X] T077 Update HomeView.vue in src/views/HomeView.vue — display due flashcard count from flashcard store, "Review Due Cards" quick action button

**Checkpoint**: Flashcards fully functional. Auto-generated from exercise mistakes and chat corrections. Manual deck creation and card editing. SM-2 spaced repetition scheduling. Due card counts on dashboard.

---

## Phase 9: Content Import (Cross-cutting)

**Goal**: Users paste text or URLs, system extracts German vocabulary, sentences, and phrases via the LLM.

**Independent Test**: Paste a URL and plain text, verify extracted words/sentences/phrases are added to the library and appear in exercises.

### Tests for Phase 9

- [X] T078 [P] Unit test for extract server route in tests/unit/server/extract.test.ts — test: valid URL returns title + content, invalid URL returns 400, unreachable URL returns 502, HTML with article content extracts readable text
- [X] T079 [P] Unit test for extract-text server route in tests/unit/server/extractText.test.ts — test: text input returns structured words/sentences/phrases JSON, malformed LLM response retries once then returns 422
- [X] T080 [P] Unit test for extractor service in tests/unit/services/extractor.test.ts — test: extractFromUrl calls /api/extract and returns content, extractFromText calls /api/extract-text and returns typed data, error handling for network failures

### Implementation for Phase 9

- [X] T081 Create URL extraction route in server/routes/extract.ts — validate URL (HTTP/HTTPS only, reject file:// and javascript://), fetch with 15s timeout and 5MB body limit, parse with Readability + linkedom via server/utils/readability.ts, return title + content + excerpt
- [X] T082 Create readability utility in server/utils/readability.ts — parses HTML string using linkedom to create DOM, runs Readability to extract article content, returns { title, textContent, excerpt }
- [X] T083 Create LLM text extraction route in server/routes/extractText.ts — receives text + focusAreas, sends to LLM with structured prompt requesting JSON output of words/sentences/phrases, parses response, retries once on malformed JSON, returns typed extraction result
- [X] T084 Create extractor client service in src/services/extractor.ts — `extractFromUrl(url)` calls POST /api/extract, `extractFromText(text, focusAreas)` calls POST /api/extract-text, both with error handling and typed responses
- [X] T085 Create ImportView.vue in src/views/ImportView.vue — tabbed interface: "Paste Text" tab (textarea) and "URL" tab (URL input), "Extract" button, loading state during extraction, results display showing extracted words/sentences/phrases in categorized lists, "Add to Library" button per item or "Add All", items are added to respective stores (exercise store for sentences, phrase store for phrases) with source: "extracted"
- [X] T086 Wire extracted content into stores — add `addWord(word)` to exercise store or a new word store composable, add `addSentence(sentence)` to exercise store, add `addPhrase(phrase)` to phrase store — all with `source: "extracted"`

**Checkpoint**: Content import functional. Users paste URLs or text, LLM extracts vocabulary/sentences/phrases, extracted items appear in exercises and phrase library.

---

## Phase 10: Agent Management (Settings)

**Goal**: Users create, edit, and delete custom AI agents with distinct personas.

### Tests for Phase 10

- [X] T087 [P] Unit test for SettingsView agent management in tests/unit/views/SettingsView.test.ts — test: displays list of agents, create new agent opens form, edit existing agent loads persona, delete non-default agent removes it, cannot delete default agents

### Implementation for Phase 10

- [X] T088 Create SettingsView.vue in src/views/SettingsView.vue — sections: Exercise Settings (session size slider, review ratio slider, category checkboxes), Agent Management (list of agents with edit/delete, "Create Agent" button), Data Management (export/import localStorage, clear all data with confirmation)
- [X] T089 Create agent creation/editing form in src/components/chat/AgentEditor.vue — fields: name, avatar (emoji picker or text input), persona/system prompt (textarea with guidance text), teaching style description — save creates/updates agent in chat store
- [X] T090 Wire agent management into ChatView.vue — AgentSelector shows all agents including custom ones, "New Agent" button opens AgentEditor modal, long-press/right-click on agent card shows edit/delete options

**Checkpoint**: Users can create custom agents with unique personas, edit existing agents, and manage their AI teacher lineup from settings.

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Quality improvements, security hardening, and UX polish across all user stories

- [X] T091 [P] Add loading states and skeleton screens to all views — ExerciseView (loading exercises), ChatView (waiting for response), ImportView (extracting), FlashcardReviewView (loading deck)
- [X] T092 [P] Add error boundary components — global error handler in App.vue, per-view error states for LLM unavailability (FR-013), network errors, localStorage quota exceeded
- [X] T093 [P] Add keyboard shortcuts — spacebar to flip flashcard, Enter to submit exercise, Escape to cancel, arrow keys to navigate word tiles
- [X] T094 Input sanitization audit — verify all user text inputs are sanitized before being sent to LLM or rendered in UI, URL validation in server/routes/extract.ts rejects non-HTTP protocols, body size limits on all server routes
- [X] T095 [P] Add responsive design — ensure all views work on mobile viewport widths (360px+), touch-friendly tap targets for word tiles and flashcards
- [X] T096 Performance audit — verify exercise feedback is < 2 seconds, LLM streaming starts < 3 seconds, UI interactions < 100ms, localStorage stays within 5MB budget with typical usage
- [X] T097 Run quickstart.md validation — follow every step in quickstart.md on a clean checkout, verify all commands work and all features are accessible
- [X] T098 [P] Add visual feedback and micro-animations — word tile drag/click animations, correct/incorrect answer animations, flashcard flip animation, match pair clear animation, chat message appear animation

**Checkpoint**: All user stories polished, security hardened, responsive, accessible via keyboard, with loading states and error handling throughout.

---

## Phase 12: Post-Launch Enhancements

**Purpose**: Content expansion, UX improvements, and new features added after initial launch (2026-05-16)

### Content Expansion

- [X] T099 [P] Expand src/data/words.json from ~100 entries to 684 entries — added 14 new categories (body, communication, education, emotions, general, geography, health, home, language, leisure, nature, opinions, science, shopping) covering nouns, verbs, adjectives, adverbs, prepositions, conjunctions, pronouns, and question words; IDs w-001 through w-684; all entries include exampleSentence, exampleTranslation, category, level: "B1", source: "seed"
- [X] T100 [P] Expand src/data/phrases.json from 30 to 50 colloquial phrases — added 20 new entries (p-031 through p-050) including Das kommt darauf an, Mir egal, So ein Mist!, Keine Ahnung, Auf jeden Fall, Na klar, and 14 others; IDs p-001 through p-050
- [X] T101 [P] Expand src/data/sentences.json from 50 to 75 exercise sentences — added 25 new entries (s-051 through s-075) referencing word IDs from expanded vocabulary; sentences include distractors, alternatives, and grammarFocus tags

### Seeded Flashcard Decks

- [X] T102 Add `seedDefaultDecks(words, phrases)` to src/stores/flashcard.ts — introduces `SEED_VERSION = 2` constant and `seededVersion` persisted ref; on version mismatch deletes previous seed decks by matching `SEED_DECK_NAMES` and recreates three decks: "Everyday Verbs" (all verb words), "Colloquial Phrases" (all 50 phrases, back includes meaning + example), "Essential Vocabulary" (all non-verb words); call from FlashcardsView.vue `onMounted` so decks are pre-populated on first visit; deck sizes: ~100+ verbs, 50 phrases, ~580+ vocabulary

### Exercise Randomization Fix

- [X] T103 Fix exercise randomization in src/services/exerciseEngine.ts — `selectExercises` was slicing `remaining` before shuffling, causing the same sentences to always appear first; fixed by wrapping the filter result in `shuffle()` before slicing: `const remaining = shuffle(filteredSentences.filter(...))` ensuring varied exercise sets each session

### Free-Text Answer Mode (User Story 6)

- [X] T104 [P] Add `checkAnswerWithLLM(promptText, expectedAnswer, userAnswer, reverse?)` to src/services/llm.ts — non-streaming call with `temperature: 0.1`, system prompt instructs lenient grading (accept valid word orders, articles, capitalisation) while rejecting wrong vocabulary or broken grammar; response parsed as `{"correct": bool, "explanation": string}` JSON with regex extraction fallback; returns `{ correct: boolean; explanation: string }`
- [X] T105 [US6] Rewrite src/components/exercises/SentenceBuilder.vue to support free-text toggle — adds `freeTextMode` ref persisted to `localStorage` key `sb-free-text-mode`; toggle button in prompt header switches between tile interface and `<input type="text">`; `submit()` made `async`: exact-match path resolves immediately (no LLM call), non-matching free-text path sets `llmChecking = true`, calls `checkAnswerWithLLM`, shows spinner div `.llm-checking` during check, displays `.ai-note` with AI explanation after verdict; `emit('result', ...)` deferred to `finally` block so Next button stays disabled during LLM check; `@keyup.enter` on text input triggers submit; mode preference persists across exercises and page reloads

### Documentation Updates

- [X] T106 [P] Update specs/001-german-b1-learning-app/spec.md — status changed to "Implemented"; added User Story 6 (Free-Text Answer Input, P3) with 6 acceptance scenarios; added FR-016 (free-text toggle with exact-match-first + LLM fallback) and FR-017 (loading indicator + AI explanation display); updated SC-008 (2s exact-match / 10s LLM path SLA split); added SC-009 (90% acceptance rate for valid alternative translations); updated edge case for alternative translations to cover both tile mode (stored alternatives) and free-text mode (LLM verification)

**Checkpoint**: Vocabulary database expanded to 684 words and 50 phrases; three pre-seeded flashcard decks auto-populate on first visit; exercise sessions are properly randomized; users can toggle free-text input mode with LLM-backed answer verification; spec fully reflects implemented feature set.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phases 3-7)**: All depend on Foundational phase completion
  - User stories can then proceed in priority order (P1 → P2 → P3 → P4 → P5)
  - US3/US5 modify ExerciseView (shared file — sequential)
- **Flashcards (Phase 8)**: Depends on Phase 2 (Foundational), benefits from Phase 3 (US1) being complete for auto-generation hookup
- **Content Import (Phase 9)**: Depends on Phase 2 (Foundational LLM client)
- **Agent Management (Phase 10)**: Depends on Phase 4 (US2 chat store)
- **Polish (Phase 11)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — No dependencies on other stories
- **US2 (P2)**: Can start after Phase 2 — No dependencies on other stories
- **US3 (P3)**: Can start after Phase 2 — Modifies ExerciseView (shared with US1), so do sequentially after US1
- **US4 (P4)**: Can start after Phase 2 — Independent, but integrates phrases into exercise engine
- **US5 (P5)**: Can start after Phase 2 — Modifies ExerciseView and exerciseEngine (shared), so do after US3
- **Phase 8 (Flashcards)**: Can start after Phase 2 — Hooks into US1 and US2 stores at end
- **Phase 9 (Import)**: Can start after Phase 2 — Independent server routes and view

### Within Each User Story

- Tests MUST be written and FAIL before implementation (Constitution Principle IV)
- Components before views
- Services before components that use them
- Store actions before components that call them

### Parallel Opportunities

- All Setup tasks marked [P] (T003-T007, T010-T011) can run in parallel
- All Foundational tasks marked [P] (T014-T017) can run in parallel
- Within each user story, tests marked [P] can run in parallel
- Within each user story, independent components marked [P] can run in parallel
- Phase 8 (Flashcards) and Phase 9 (Import) can run in parallel with each other
- US1 and US2 can run in parallel (different views, different stores, different components)

---

## Parallel Example: User Story 1

```bash
# Launch all tests together (write first, verify they fail):
Task: T024 "Unit test for SentenceBuilder in tests/unit/components/exercises/SentenceBuilder.test.ts"
Task: T025 "Unit test for WordTile in tests/unit/components/common/WordTile.test.ts"
Task: T026 "Integration test for sentence build flow in tests/integration/exercises/sentenceBuild.test.ts"

# Then launch parallel components:
Task: T027 "Create WordTile.vue in src/components/common/WordTile.vue"
Task: T028 "Create FeedbackBanner.vue in src/components/common/FeedbackBanner.vue"

# Then sequential (depends on components above):
Task: T029 "Create SentenceBuilder.vue in src/components/exercises/SentenceBuilder.vue"
Task: T030 "Create useHint composable in src/composables/useHint.ts"
Task: T031 "Create ExerciseView.vue in src/views/ExerciseView.vue"
Task: T032 "Create ResultsView.vue in src/views/ResultsView.vue"
Task: T033 "Update HomeView.vue with practice button"
```

## Parallel Example: US1 + US2 Simultaneously

```bash
# After Phase 2 completes, both stories can start in parallel:

# Developer A: US1 (Sentence Building)
Task: T024-T026 (tests) → T027-T028 (components) → T029-T033 (views)

# Developer B: US2 (AI Chat)
Task: T034-T036 (tests) → T037-T044 (store, components, views)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test sentence-building exercises independently
5. Demo: User can practice German sentence building with feedback

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 (Sentence Building) → Test → Demo (MVP!)
3. Add US2 (AI Chat) → Test → Demo (conversational practice)
4. Add US3 (Matching) → Test → Demo (exercise variety)
5. Add Phase 8 (Flashcards) → Test → Demo (spaced repetition)
6. Add US4 (Phrases) → Test → Demo (colloquial library)
7. Add US5 (Variable Directions) → Test → Demo (full exercise variety)
8. Add Phase 9 (Import) → Test → Demo (content expansion)
9. Add Phase 10 (Agent Management) → Test → Demo (custom agents)
10. Phase 11 (Polish) → Final validation
11. Phase 12 (Post-Launch) → Expanded vocabulary, seeded decks, free-text mode

---

## Notes

- [P] tasks = different files, no dependencies on other in-progress tasks
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing (Constitution Principle IV: Test-First)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Seed data (T015-T017) starts with ~100 words, ~50 sentences, ~30 phrases — enough for initial sessions. Expand via Content Import (Phase 9) or manually
