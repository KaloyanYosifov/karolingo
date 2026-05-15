# Research: Interactive AI Corrections

**Branch**: `002-interactive-ai-corrections` | **Date**: 2026-05-16

## Q1: How to enforce strict JSON output from the LLM without function-calling support

**Decision**: System-prompt JSON schema enforcement (Laravel AI SDK pattern)

**Rationale**: The `good-MOE` model served via the local OpenAI-compatible endpoint does not guarantee structured output / function-calling availability. The Laravel AI SDK achieves reliable JSON output by:
1. Embedding the exact JSON schema in the system prompt
2. Setting temperature to `0.0` to reduce creative deviation
3. Stripping markdown fences and parsing with a try/catch on the client
4. Retrying once with an appended correction prompt on parse failure

This approach requires zero new dependencies and works with any OpenAI-compatible model.

**Alternatives considered**:
- OpenAI `response_format: { type: "json_object" }` — not guaranteed on `good-MOE`; rejected
- Two-pass extraction (stream full text, then parse) — adds latency without reliability benefit; rejected
- Zod/TypeBox schema generation — adds a dependency for no runtime gain; the TypeScript interface is sufficient; rejected

---

## Q2: How to run corrections in parallel without blocking the streamed reply

**Decision**: `Promise.allSettled` with independent callbacks

**Rationale**: The existing `chatCompletion` streaming function yields tokens via an async generator. The corrections call uses `chatCompletionText` (non-streaming). These are independent fetches to the same proxy — they can run in parallel. `Promise.allSettled` is preferred over `Promise.all` so a corrections failure never rejects the outer promise and kills the streaming reply.

The streaming reply emits tokens via the existing `onToken` callback before corrections settle. The UI displays the reply immediately and updates the message's `corrections` field reactively once the second promise settles.

**Alternatives considered**:
- Sequential (stream first, then corrections) — adds ~1-2 s to highlight appearance; rejected
- Single combined LLM call returning streaming JSON — complex parsing, no meaningful benefit; rejected

---

## Q3: How to map corrections to inline character spans reliably

**Decision**: UTF-16 code-unit offsets via `String.prototype.slice`

**Rationale**: JavaScript strings are UTF-16. German umlauts (ä, ö, ü, ß) and all standard B1-level characters are in the BMP (Basic Multilingual Plane) and therefore represented as single code units. `String.prototype.slice(start, end)` is correct for all characters the app will encounter. The LLM prompt instructs the model to use the exact substring from the learner's text as `original`, which allows the client to locate the span with `indexOf` as a fallback if provided offsets are wrong.

**Fallback logic in `ErrorHighlight.vue`**:
1. Use `startIndex`/`endIndex` from payload
2. If `content.slice(startIndex, endIndex) !== error.original`, fall back to `content.indexOf(error.original)` to re-locate the span
3. If still not found, render the correction without highlighting (graceful degradation)

**Alternatives considered**:
- Byte offsets — JavaScript has no native byte-string slicing; conversion adds complexity; rejected
- Word-token matching (no offsets) — unreliable for multi-word spans and punctuation; rejected

---

## Q4: Exercise chat panel — context injection approach

**Decision**: Injected system message in local conversation history

**Rationale**: `ExerciseChatPanel.vue` maintains its own local `messages` ref (not stored in Pinia). On mount, it prepends a system message with the exercise context (prompt, correct answer, learner's answer). It then calls `chatCompletion` directly (the same service used by the main chat store). This is the simplest possible integration — zero changes to `chat.ts` or any existing store.

The panel is mounted/unmounted with the results view. Session state is not persisted — the panel is a throwaway learning aid, not a persistent conversation.

**Alternatives considered**:
- Reusing the existing agent chat store — would pollute agent conversation history with exercise meta-context; rejected
- Storing exercise chat in Pinia — unnecessary persistence for a one-off explanatory conversation; rejected
