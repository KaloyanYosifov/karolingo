# Data Model: Read-Aloud Speaking Trainer

**Date**: 2026-06-24 | All types added to `src/types/index.ts`.

## Transcription payload (server → client)

### PronounceWord
| Field | Type | Notes |
|-------|------|-------|
| word | string | Recognized token as emitted by Whisper |
| start | number | Start time (s) |
| end | number | End time (s) |
| probability | number | Per-word confidence 0–1 |

### PronounceResponse
| Field | Type | Notes |
|-------|------|-------|
| text | string | Full recognized transcript |
| words | PronounceWord[] | Empty array when word-timestamps unavailable (fallback) |
| segments | { avg_logprob: number; no_speech_prob: number }[] | Segment-level context |

**Validation**: `text` always present. `words` may be empty (fallback path) → scorer degrades to whole-line intelligibility without per-word clarity.

## Scoring (pure client service output)

### WordStatus
`'good' | 'shaky' | 'missed' | 'wrong'`
- `good` — target word matched, `probability ≥ CLARITY_THRESHOLD`
- `shaky` — target word matched, `probability < CLARITY_THRESHOLD`
- `wrong` — target word substituted by a different spoken word
- `missed` — target word not present in the transcript

### ScoredWord
| Field | Type | Notes |
|-------|------|-------|
| target | string | Original target token (display form) |
| status | WordStatus | Verdict |
| spoken | string? | What was heard in its place (for `wrong`/`shaky`) |
| probability | number? | Whisper confidence when available |

### PronunciationResult
| Field | Type | Notes |
|-------|------|-------|
| itemId | string | The SpeakingItem practiced |
| target | string | Target line |
| transcript | string | What Whisper heard |
| perWord | ScoredWord[] | One entry per target token |
| intelligibility | number | 0–1, recognized target words ÷ total |
| clarity | number | 0–1, mean probability of matched words |
| overall | number | 0–100 weighted blend (named constants) |
| quality | number | 0–5, SM-2 input derived from `overall` |
| troubleWords | string[] | Substituted + low-probability target words |
| attemptedAt | string | ISO timestamp |

**Derivation rules**:
- `intelligibility = (matched + shaky) / targetTokenCount` (recognized = matched or shaky).
- `clarity = mean(probability of matched+shaky tokens)`; if `words` empty → `clarity = intelligibility` (fallback).
- `overall = round(100 * (W_INTEL * intelligibility + W_CLARITY * clarity))`, weights sum to 1.
- `quality = clamp(round(overall / 20), 0, 5)`.

## Practice content

### SpeakingItem
| Field | Type | Notes |
|-------|------|-------|
| id | string | Stable id derived from source item |
| german | string | Target line to read |
| english | string? | Prompt shown in recall mode |
| source | 'sentence' \| 'phrase' | Origin content pool |

**Source mapping**: from existing `Sentence` (`german`, `english`) and `ColloquialPhrase` (`german`, `meaning` → english prompt). No new content.

### SpeakingSession
| Field | Type | Notes |
|-------|------|-------|
| id | string | Session id |
| items | SpeakingItem[] | Ordered N items |
| currentIndex | number | Position pointer |
| results | PronunciationResult[] | One per completed item (last attempt) |
| status | 'active' \| 'completed' \| 'abandoned' | Lifecycle |
| startedAt | string | ISO |
| completedAt | string \| null | ISO when completed |

**State transitions**: `active → completed` when `currentIndex` passes the last item; `active → abandoned` if the learner exits early. Mirrors `FrenzySession` lifecycle.

## Scheduling

### PronunciationMastery (SR record)
| Field | Type | Notes |
|-------|------|-------|
| itemId | string | SpeakingItem id |
| interval | number | Days until next review (SM-2) |
| repetition | number | SM-2 repetition count |
| efactor | number | SM-2 ease factor (≥1.3) |
| dueDate | string | ISO due date |
| lastScore | number | Last `overall` (0–100) |

Satisfies the generalized SR-record interface `{ interval, repetition, efactor, dueDate }` consumed by `sm2()` / `isDue()`. Stored as `Map<itemId, PronunciationMastery>` in the speaking store.

## Persistence

The speaking store persists via `pinia-plugin-persistedstate` (localStorage) using the existing `mapSetSerializer`/`reviveMapsAndSets` for the `Map` field, plus a best-effort `apiPersist` mirror — identical to `flashcard`/`frenzy` stores.
