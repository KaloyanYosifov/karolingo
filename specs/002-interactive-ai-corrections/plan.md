# Implementation Plan: Interactive AI Corrections

**Branch**: `002-interactive-ai-corrections` | **Date**: 2026-05-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-interactive-ai-corrections/spec.md`

## Summary

Add structured AI-powered correction analysis to the existing German B1 learning app. When a learner sends a German message in free-text chat, a parallel non-streaming LLM call enforces a strict JSON corrections schema — returning error highlights (span offsets, corrections, explanations, categories) alongside the live-streamed conversational reply. When a learner fails an exercise, a context-aware chat panel appears below the result so they can ask the AI why their answer was wrong. No new backend infrastructure needed; all calls go through the existing `/api/chat` proxy. The strict-JSON approach mirrors how the Laravel AI SDK forces structured output: a system prompt that dictates the exact schema, temperature `0.0`, and a client-side parse-and-retry guard.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), targeting ESNext

**Primary Dependencies**: Vue 3 (Composition API), Pinia — no new dependencies needed

**Backend**: Existing `Bun.serve()` proxy at `/api/chat` — no changes required; the corrections call is a second non-streaming POST through the same endpoint

**Storage**: Session-scoped in-memory (corrections log not persisted to localStorage; existing `mistakeLog` in Pinia is unaffected)

**Testing**: Vitest (unit + integration), Vue Test Utils, Playwright (e2e)

**Target Platform**: Local web SPA — same as base app

**Project Type**: Web application (Vue SPA + existing Bun backend proxy)

**Performance Goals**: Corrections JSON arrives within 2 s of user message send; streaming reply starts within 3 s (unchanged); highlight rendering within 100 ms of corrections payload arrival

**Constraints**: Zero new npm packages. Corrections call runs in parallel with streaming — UI handles interleaved async completion reactively. JSON parse failures are silently discarded (no error surface to user). Session error log capped at 200 entries.

**Scale/Scope**: Corrections feature applies only to learner (user-role) messages. Exercise chat panel appears only after a failed exercise attempt. Single-user, session-scoped.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Security-First | PASS | All LLM calls go through the existing validated proxy. Corrections JSON is parsed with try/catch and validated against the TypeScript schema before use — malformed payloads are silently discarded. No new endpoints or input boundaries. Correction payload rendered via Vue template binding (auto-escaped), preventing XSS from injected AI content. |
| II. Performance | PASS | Corrections call is parallel and non-blocking — it does not delay the streamed conversational reply. Highlight rendering is O(n) where n = error span count (always small, bounded < 20 per message). Session error log capped at 200 entries. |
| III. Dependency Safety | PASS | Zero new dependencies. Builds entirely on existing Vue 3, Pinia, and the existing LLM service (`chatCompletionText`). |
| IV. Test-First | PASS | TDD workflow: unit tests for `analyzeCorrections` (JSON enforcement, parse failure, empty result, retry logic), composable tests for `useCorrections`, component tests for `ErrorHighlight` and `ExerciseChatPanel`, integration tests for the parallel chat corrections flow, e2e for the exercise panel golden path. |
| V. Specification Compliance | PASS | All 11 FRs and 6 SCs traceable to implementation tasks. Quickstart smoke test covers the golden path for both correction highlights and exercise chat panel. |

**Post-Phase 1 re-check**: All principles still satisfied. `CorrectionPayload` schema validated in TypeScript at the service boundary. No new abstractions beyond what the spec requires. No additional dependencies.

## Project Structure

### Documentation (this feature)

```text
specs/002-interactive-ai-corrections/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Phase 0 research output
├── data-model.md        # Phase 1 data model
├── quickstart.md        # Phase 1 quickstart guide
├── contracts/
│   └── correction-payload.md   # Strict JSON schema contract
└── checklists/
    └── requirements.md  # Spec quality checklist
```

### Source Code (repository root)

```text
src/
├── types/
│   └── index.ts                        # + CorrectionError, CorrectionPayload, MessageWithCorrections
├── services/
│   └── llm.ts                          # + analyzeCorrections()
├── composables/
│   └── useCorrections.ts               # NEW — session error log, parallel call lifecycle
├── components/
│   ├── chat/
│   │   ├── ChatMessage.vue             # MODIFIED — renders ErrorHighlight spans
│   │   └── ChatInput.vue               # MODIFIED — triggers analyzeCorrections on send
│   ├── corrections/                    # NEW directory
│   │   ├── ErrorHighlight.vue          # NEW — inline highlighted span with tooltip
│   │   ├── CorrectionTooltip.vue       # NEW — tooltip content (original/corrected/explanation)
│   │   ├── CorrectionSummary.vue       # NEW — session error log panel, grouped by category
│   │   └── ExerciseChatPanel.vue       # NEW — chat panel below failed exercise
│   └── common/
│       └── NoErrorsBadge.vue           # NEW — "✓ No errors" indicator
├── stores/
│   └── chat.ts                         # MODIFIED — sendMessage fires analyzeCorrections in parallel
└── views/
    ├── ChatView.vue                    # MODIFIED — CorrectionSummary toggle button
    └── ResultsView.vue                 # MODIFIED — ExerciseChatPanel on failed attempts

tests/
├── unit/
│   ├── services/
│   │   └── llm.corrections.spec.ts     # analyzeCorrections unit tests
│   └── components/
│       ├── ErrorHighlight.spec.ts
│       └── ExerciseChatPanel.spec.ts
├── integration/
│   └── corrections/
│       └── chatCorrectionsFlow.spec.ts
└── e2e/
    └── corrections.spec.ts
```

**Structure Decision**: All new correction UI lives under `src/components/corrections/` to keep the change surface isolated. The `useCorrections` composable owns the session error log so both `ChatView` and `ResultsView` can share it without prop-drilling.

## Complexity Tracking

No constitution violations. The parallel LLM call pattern is the simplest design that satisfies the spec without blocking streaming.

---

## Phase 0: Research

### research.md

**Decision: Strict JSON enforcement via system prompt (no function-calling required)**

The `good-MOE` model served via the local OpenAI-compatible API does not guarantee function-calling / tool support. The Laravel AI SDK's strict-output pattern is replicated entirely in the system prompt:

1. The system prompt for corrections states: *"You MUST respond with ONLY valid JSON. No prose, no markdown, no explanation outside the JSON object."* The exact target schema is embedded in the prompt.
2. Temperature set to `0.0` for the corrections call — minimises creative deviation from the schema.
3. Client-side: JSON parsed with try/catch. On failure, one retry is attempted with an appended message *"Your previous response was not valid JSON. Respond with ONLY the JSON object."* If the retry also fails, the payload is discarded (FR-010 — no error surface to user).

**Decision: Parallel async — corrections does not block streaming**

The updated `sendMessage` flow in `chat.ts`:

```typescript
// Fire both in parallel; streaming tokens emit immediately via onToken
const [_, corrections] = await Promise.allSettled([
  streamConversationalReply(messages, onToken),
  analyzeCorrections(userContent),
])
// Attach corrections to the user message after both settle
```

The streaming conversational reply is unaffected. Corrections update the message reactively once resolved.

**Decision: Character-offset span highlighting**

`startIndex`/`endIndex` are UTF-16 code-unit offsets into `message.content` (JavaScript's native string indexing). `ErrorHighlight.vue` splits the message string into segments using `String.prototype.slice` — correct for all German characters including umlauts (ä ö ü) which are single code units in UTF-16.

Multiple overlapping corrections (rare) are merged into a single span covering the full range before rendering.

**Decision: Exercise chat panel — context via injected system message**

`ExerciseChatPanel.vue` initialises a local conversation history with one system message:

```
You are a German language tutor.
The learner just attempted this exercise and answered incorrectly.
Exercise prompt: {exercisePrompt}
Correct answer: {correctAnswer}
Learner's answer: {userAnswer}
Help them understand what was wrong and guide them to the right form. Be concise and encouraging.
```

This reuses `chatCompletion` streaming with zero modifications to the existing LLM service. The panel is mounted inside `ResultsView.vue` conditionally on `!sessionResult.correct`.

---

## Phase 1: Design & Contracts

### Data Model

Full details in [data-model.md](data-model.md). Additions to `src/types/index.ts`:

```typescript
export type CorrectionCategory = 'grammar' | 'vocabulary' | 'word-order' | 'spelling'

export interface CorrectionError {
  original: string       // erroneous span as it appears in message content
  corrected: string      // suggested correct form
  explanation: string    // 1-2 sentence rule description
  category: CorrectionCategory
  startIndex: number     // inclusive char offset into message content
  endIndex: number       // exclusive char offset into message content
}

export interface CorrectionPayload {
  errors: CorrectionError[]
  hasErrors: boolean
  overallFeedback: string  // 1 sentence positive/neutral summary
}

// Extends Message — new fields are always optional; existing chat history unaffected
export interface MessageWithCorrections extends Message {
  corrections?: CorrectionPayload
  correctionsStatus?: 'pending' | 'resolved' | 'failed'
}
```

### LLM Service Contract

New export in `src/services/llm.ts`:

```typescript
export async function analyzeCorrections(
  userText: string,
  context?: string,
): Promise<CorrectionPayload | null>
```

**System prompt injected by `analyzeCorrections`**:

```
You are a German language correction engine.
Analyse the LEARNER TEXT below and return ONLY valid JSON — no prose, no markdown fences.

JSON schema (respond with this exact structure):
{
  "errors": [
    {
      "original": "<exact erroneous substring from LEARNER TEXT>",
      "corrected": "<correct German form>",
      "explanation": "<1-2 sentence grammar/vocabulary rule>",
      "category": "<grammar|vocabulary|word-order|spelling>",
      "startIndex": <integer char offset, inclusive>,
      "endIndex": <integer char offset, exclusive>
    }
  ],
  "hasErrors": <true|false>,
  "overallFeedback": "<one encouraging sentence>"
}

If there are no errors: {"errors":[],"hasErrors":false,"overallFeedback":"..."}
Return ONLY the JSON object. Nothing else.

LEARNER TEXT: {userText}
```

Options: `temperature: 0.0`, `maxTokens: 512`, `stream: false`.

Full contract in [contracts/correction-payload.md](contracts/correction-payload.md).

### Agent Context Update

`CLAUDE.md` updated to point to `specs/002-interactive-ai-corrections/plan.md` as the current active plan.

---

## Quickstart (Developer Smoke Test)

Full steps in [quickstart.md](quickstart.md). Summary:

1. `bun run dev` — start dev and proxy servers
2. Open Chat view, select any agent
3. Send: *"Ich habe ein Hunger"* — a deliberate article error
4. **Expected**: reply streams in; ~1-2 s later, *"ein Hunger"* is highlighted in the sent bubble; hovering shows *"einen Hunger — Hunger is masculine, requiring the accusative article 'einen'"*
5. Click the correction summary button (top-right of chat) — *"Artikel-Fehler × 1"* visible
6. Navigate to Exercises → sentence-builder → submit a wrong answer
7. **Expected**: Results screen shows a "Chat with AI" section below; send *"Warum war meine Antwort falsch?"* — AI responds with exercise-specific explanation
