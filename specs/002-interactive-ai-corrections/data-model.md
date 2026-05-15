# Data Model: Interactive AI Corrections

**Branch**: `002-interactive-ai-corrections` | **Date**: 2026-05-16

## New Types (additions to `src/types/index.ts`)

### `CorrectionCategory`

```typescript
export type CorrectionCategory = 'grammar' | 'vocabulary' | 'word-order' | 'spelling'
```

Four categories covering B1-level error types. Deliberately narrow — no finer taxonomy in v1.

---

### `CorrectionError`

Represents a single identified error in a learner message.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `original` | `string` | yes | The exact erroneous substring as it appears in the message |
| `corrected` | `string` | yes | The suggested correct German form |
| `explanation` | `string` | yes | 1-2 sentence grammar or vocabulary rule |
| `category` | `CorrectionCategory` | yes | Error type |
| `startIndex` | `number` | yes | Inclusive UTF-16 char offset into parent message `content` |
| `endIndex` | `number` | yes | Exclusive UTF-16 char offset into parent message `content` |

**Validation rules**:
- `original.length > 0`
- `corrected.length > 0`
- `explanation.length > 0`
- `0 <= startIndex < endIndex`
- `endIndex <= message.content.length`
- `message.content.slice(startIndex, endIndex)` should equal `original`; if not, `indexOf` fallback is used

---

### `CorrectionPayload`

The full structured corrections result returned by `analyzeCorrections()`.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `errors` | `CorrectionError[]` | yes | Empty array if no errors found |
| `hasErrors` | `boolean` | yes | Convenience flag; `true` iff `errors.length > 0` |
| `overallFeedback` | `string` | yes | One encouraging summary sentence |

---

### `MessageWithCorrections`

Extends the existing `Message` type with optional correction data. The two new fields are always optional so existing persisted chat histories deserialise without migration.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `corrections` | `CorrectionPayload \| undefined` | no | Populated once `analyzeCorrections` resolves |
| `correctionsStatus` | `'pending' \| 'resolved' \| 'failed' \| undefined` | no | Tracks the parallel call lifecycle for UI feedback |

---

## Session Error Log (in-memory, not persisted)

The `useCorrections` composable maintains a session-scoped log:

```typescript
interface SessionErrorEntry {
  messageTimestamp: string      // ties back to the source message
  error: CorrectionError
}

// In useCorrections composable:
const sessionErrorLog = ref<SessionErrorEntry[]>([])  // capped at 200
```

**Grouping for `CorrectionSummary.vue`**:

The summary groups by `CorrectionCategory` and counts instances. Display order: grammar → vocabulary → word-order → spelling.

---

## State Transitions for `correctionsStatus`

```
undefined (message created)
    → 'pending'   (analyzeCorrections call dispatched)
    → 'resolved'  (payload parsed successfully)
    → 'failed'    (parse failed after retry; corrections field remains undefined)
```

The UI uses `correctionsStatus` to show a subtle loading indicator on the message bubble while `pending`, then renders highlights once `resolved`, and shows nothing extra on `failed`.

---

## Existing Types — No Breaking Changes

The existing `Message` interface in `src/types/index.ts` is **not modified**. `MessageWithCorrections extends Message` — the chat store's `AgentMemory.conversationHistory: Message[]` continues to work. The chat store casts to `MessageWithCorrections` only at the point of corrections attachment, preserving backwards compatibility with persisted localStorage data.

The existing `MistakeEntry` type (used for the persistent mistake log and flashcard auto-generation) is **unchanged**. After corrections resolve, `addMistake` is called for each `CorrectionError` to feed the existing flashcard pipeline — no new persistence logic needed.
