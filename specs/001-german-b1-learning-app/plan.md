# Implementation Plan: German B1 Interactive Learning App

**Branch**: `001-german-b1-learning-app` | **Date**: 2026-05-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-german-b1-learning-app/spec.md`

## Summary

Build an interactive German B1 learning web application with sentence-building exercises, word matching, flashcards (auto-generated + manual with SM-2 spaced repetition), multiple AI conversation agents with distinct personas and independent memory, colloquial phrase library, and content extraction from text/URLs. The app is a Vue 3 SPA using Bun as runtime, with a thin Bun backend proxy for LLM communication (OpenAI-compatible API at `http://localhost:6003`, model `good-MOE`) and URL content extraction. All user data persists in localStorage via Pinia stores.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), targeting ESNext

**Primary Dependencies**: Vue 3 (Composition API), Vue Router 4, Pinia + pinia-plugin-persistedstate, Vite (bundler/dev server)

**Backend**: Bun.serve() proxy (~50 lines) — forwards `/api/chat` to LLM, `/api/extract` for URL scraping with `@mozilla/readability` + `linkedom`

**Storage**: Browser localStorage via Pinia persisted stores (no server-side database)

**Testing**: Vitest (unit + integration), Vue Test Utils, Playwright (e2e)

**Target Platform**: Local web application (SPA) — no cloud deployment, no authentication

**Project Type**: Web application (Vue SPA + Bun backend proxy)

**Performance Goals**: Exercise feedback < 2 seconds, LLM streaming response start < 3 seconds, UI interactions < 100ms

**Constraints**: Offline-capable for exercises (LLM features require the local LLM), single-user, all data in localStorage (5-10MB budget)

**Scale/Scope**: Single user, ~500 seed vocabulary items, ~200 seed sentences, ~50 colloquial phrases, 10 views/pages

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Security-First | PASS | No auth needed (local-only). Input sanitization on URL extraction endpoint. No secrets in code — LLM endpoint is configurable. XSS prevention via Vue's template escaping. URL validation before server-side fetch. |
| II. Performance | PASS | SM-2 is O(1) per card. Exercise generation from local JSON is O(n) where n is small (~500 items). LLM calls are async with streaming. Memory bounded: localStorage cap enforced, sliding window on chat history (40 messages). |
| III. Dependency Safety | PASS | Minimal dependencies: Vue ecosystem (official), `@mozilla/readability` (Mozilla-maintained), `linkedom` (well-maintained, no CVEs), `pinia-plugin-persistedstate` (widely used). All from official npm registry. Lockfile committed. |
| IV. Test-First | PASS | Vitest for unit/integration tests. Acceptance scenarios from spec mapped 1:1 to test cases. Tests written before implementation per TDD workflow. |
| V. Specification Compliance | PASS | All 15 FRs and 8 SCs traceable to implementation tasks. Quickstart is executable as smoke test. |

**Post-Phase 1 re-check**: All principles still satisfied. No new dependencies or architectural patterns introduced beyond what was validated above. The Bun proxy adds input validation (URL allowlist, body size limits) per Security-First. Rate limiting is not required for a local-only single-user app.

## Project Structure

### Documentation (this feature)

```text
specs/001-german-b1-learning-app/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Phase 0 research output
├── data-model.md        # Phase 1 data model
├── quickstart.md        # Phase 1 quickstart guide
├── contracts/
│   ├── llm-proxy-api.md # Backend proxy API contract
│   └── ui-routes.md     # Vue Router route contract
└── checklists/
    └── requirements.md  # Spec quality checklist
```

### Source Code (repository root)

```text
src/
├── assets/              # Global CSS, fonts
├── components/
│   ├── common/          # WordTile, FeedbackBanner, ProgressBar, Timer
│   ├── exercises/       # SentenceBuilder, WordMatcher, FillBlank, ExerciseCard
│   ├── chat/            # ChatMessage, ChatInput, AgentSelector, AgentCard
│   ├── flashcards/      # FlashcardView, DeckList, DeckEditor, ReviewButtons
│   └── phrases/         # PhraseCard, PhraseDetail, CategoryList
├── composables/         # useTimer, useDragDrop, useExerciseSession, useSR
├── router/              # index.ts (route definitions)
├── services/
│   ├── llm.ts           # LLM client (fetch + streaming)
│   ├── extractor.ts     # Content extraction client
│   └── exerciseEngine.ts # Exercise generation, selection, scoring
├── stores/
│   ├── exercise.ts      # Exercise progress, session state
│   ├── flashcard.ts     # Decks, cards, SR state
│   ├── chat.ts          # Agent personas, memories, histories
│   ├── phrases.ts       # Phrase library, bookmarks
│   └── settings.ts      # App preferences
├── types/               # TypeScript interfaces (Word, Sentence, etc.)
├── views/
│   ├── HomeView.vue
│   ├── ExerciseView.vue
│   ├── ResultsView.vue
│   ├── ChatView.vue
│   ├── FlashcardsView.vue
│   ├── FlashcardReviewView.vue
│   ├── PhrasesView.vue
│   ├── ImportView.vue
│   └── SettingsView.vue
├── data/                # Seed JSON (words.json, sentences.json, phrases.json)
├── App.vue
└── main.ts

server/
├── index.ts             # Bun.serve() entry point
├── config.ts            # LLM endpoint, model name, limits
├── routes/
│   ├── chat.ts          # /api/chat proxy handler
│   ├── extract.ts       # /api/extract URL extraction handler
│   └── extractText.ts   # /api/extract-text LLM extraction handler
└── utils/
    └── readability.ts   # HTML → text extraction with Readability

tests/
├── unit/
│   ├── services/        # exerciseEngine, SM-2 algorithm
│   ├── stores/          # Pinia store tests
│   └── components/      # Component unit tests
├── integration/
│   └── exercises/       # Full exercise flow tests
└── e2e/
    └── *.spec.ts        # Playwright end-to-end tests
```

**Structure Decision**: Single-repo with Vue SPA frontend and minimal Bun backend proxy in `server/`. Not a monorepo — the backend is ~5 files that proxy to the LLM and extract content. Shared TypeScript types in `src/types/` are imported by both frontend and server.

## Complexity Tracking

No constitution violations to justify. The architecture is deliberately simple: one SPA, one proxy server, localStorage persistence. No ORMs, no external databases, no authentication layers, no build-time code generation.
