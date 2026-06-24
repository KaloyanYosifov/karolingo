# Read-Aloud Speaking Trainer — Design

**Date**: 2026-06-24
**Status**: Approved (design), pending implementation plan
**Goal**: Add a speaking-practice mode that gives a B1 learner real, per-word pronunciation feedback by reading German aloud — closing the gap that voice is currently input-only.

---

## Problem

The app covers reading, recognition, and recall well (exercises, SM-2 flashcards, frenzy, chat-with-corrections). Voice exists but is **input-only**: `transcribe.ts` runs Whisper to turn speech into text, which then flows through the same text-correction pipeline. It measures *"did Whisper understand my words,"* not *"how well did I say them."* For a learner whose stated bottleneck is **spoken fluency and pronunciation**, there is no production/pronunciation loop.

## Approach

A **read-aloud / shadowing** loop: the app shows a German target; the learner reads it aloud; the server transcribes **with per-word probabilities**; a pure client scorer aligns spoken-vs-target and blends two signals:

- **Intelligibility** — were the target words recognized at all? (catches dropped / substituted / extra words)
- **Clarity** — Whisper's per-word confidence for the words it *did* recognize. (the "approach B" signal)

The result is per-word red/amber/green feedback plus a 0–100 score that maps to an SM-2 quality and schedules the item for review.

### Why this, honestly

Without a phoneme-level scorer running locally, the most reliable signal available is *"can a German-trained ASR model understand and confidently recognize what I said?"* This is **intelligibility + ASR clarity, not a true phoneme/accent score**. Whisper is robust and may still "understand" imperfect speech, so the bar is forgiving — but for a B1 learner, *"a native-trained model understood me clearly"* is a sound, motivating target. This limitation is stated in-app so the score is not over-trusted.

## Non-goals (v1)

- Free-response / open-prompt speaking (fluency grading). Read-aloud only.
- True phoneme / accent scoring or forced alignment.
- Languages other than German.

These may follow later; they are explicitly out of scope here to keep the plan to a single feature.

---

## Architecture

Follows existing conventions: **the server stays thin** (transcribe + raw word data), **scoring is a pure, unit-tested client service** (like `exerciseEngine`, `frenzyEngine`, `spacedRepetition`).

```
SpeakingView ──record──▶ useAudioRecorder ──blob──▶ apiPronounce
                                                        │
                                              POST /api/pronounce (multipart)
                                                        │
                                          server/routes/pronounce.ts
                                                        │
                                          server/utils/whisper.ts (Bun.spawn mlx_whisper
                                                  --word-timestamps True --output-format json)
                                                        │
                            { text, words:[{word,start,end,probability}], segments:[{avg_logprob,no_speech_prob}] }
                                                        │
                                              pronunciation.ts (pure)
                                          align(target, words) → scoreAttempt()
                                                        │
                          { perWord[], intelligibility, clarity, overall, quality, troubleWords }
                                                        │
                          PronunciationFeedback (UI)  +  speaking store (SR via sm2)
```

## Components

### 1. Server — word-level transcription

- **`server/utils/whisper.ts`** *(new, extracted)* — `runWhisper(audioPath, { language, wordTimestamps })`. Lifts the existing `Bun.spawn(['mlx_whisper', …])` logic out of `transcribe.ts`, adding `--word-timestamps True --output-format json` when `wordTimestamps` is set. Handles timeout, exit-code, and temp-file lifecycle exactly as today.
- **`server/routes/transcribe.ts`** *(unchanged behaviour)* — refactored to call `runWhisper(..., { wordTimestamps: false })`; still returns `{ text }`. Chat is untouched.
- **`server/routes/pronounce.ts`** *(new)* — `POST /api/pronounce`, multipart `audio` + `language` (default `de`), same size/mime guards as transcribe (`skipBodyLimit`). Calls `runWhisper(..., { wordTimestamps: true })`, parses the JSON output file's `segments[].words[]` and segment `avg_logprob` / `no_speech_prob`. Returns:
  ```ts
  { text: string,
    words: { word: string; start: number; end: number; probability: number }[],
    segments: { avg_logprob: number; no_speech_prob: number }[] }
  ```
  Target-agnostic — the client owns the comparison. Registered in `server/index.ts` route table with `skipBodyLimit: true`.

### 2. Client scorer — `src/services/pronunciation.ts` *(new, pure)*

- `normalizeToken(s)` — lowercase, strip punctuation, treat `ß`≈`ss` and umlaut/`e`-digraphs (`ü`≈`ue`, `ö`≈`oe`, `ä`≈`ae`) as equal.
- `align(targetTokens, spokenWords)` — Needleman–Wunsch token alignment yielding ops: `match`, `substitution`, `deletion` (dropped target word), `insertion` (extra spoken word).
- `scoreAttempt(target: string, words: PronounceWord[], opts?)` → `PronunciationResult`:
  - `perWord: { target, status: 'good' | 'shaky' | 'missed' | 'wrong', spoken?, probability? }[]`
    - `good` = matched, probability ≥ threshold; `shaky` = matched but low probability; `wrong` = substituted; `missed` = dropped.
  - `intelligibility` = recognized target words / total target words.
  - `clarity` = mean probability of matched words.
  - `overall` (0–100) = blend of intelligibility and clarity (weights are named constants).
  - `quality` (0–5) = `overall` mapped to the SM-2 scale.
  - `troubleWords` = substituted + low-probability target words (drives P3 weighting and the LLM tip).
- Thresholds/weights are exported named constants for tuning and tests.

### 3. Spaced repetition reuse — `src/services/spacedRepetition.ts` *(generalized)*

`sm2()`, `isDue()` currently typed to `Flashcard`. Generalize to a minimal SR-record interface (`{ interval, repetition, efactor, dueDate }`) so speaking items reuse the exact algorithm. `Flashcard` continues to satisfy the interface — no behaviour change for existing callers.

### 4. State — `src/stores/speaking.ts` *(new, Pinia, persisted)*

- Persisted via `pinia-plugin-persistedstate` with `apiPersist` mirror, matching the other stores.
- Holds: current `SpeakingSession`, attempt `history`, and per-item `PronunciationMastery` SR records (`Map<itemId, SRRecord & { lastScore }>`).
- `selectItems(n)` — draws from existing **sentences** and **colloquial phrases**, weighted toward due / low-score items (P3 weighting builds on `troubleWords`).
- `recordResult(itemId, result)` — stores the attempt and updates the item's SR record via `sm2(record, result.quality)`.
- `dueCount` getter — for the Home dashboard.

### 5. Content source

A session = N items drawn from the existing **sentences** store/`sentences.json` (German target + English prompt) and **colloquial phrases** store (directly serves the colloquial-speech goal). No new content authoring. Each item: `{ id, german, english?, source }`.

### 6. UI

- **Route** `/speaking` → `src/views/SpeakingView.vue`. Two modes:
  - *shadowing* — show German target + optional "listen" (model audio); read it back.
  - *recall* — show English prompt, German hidden until after the attempt.
- **`src/composables/useAudioRecorder.ts`** *(new, extracted)* — the `MediaRecorder` lifecycle currently inside `VoiceInputButton.vue` (start/stop, mime, elapsed timer, 60s auto-stop, stream cleanup). Both `VoiceInputButton` and the speaking view consume it — a reuse win that shrinks `VoiceInputButton`.
- **`src/composables/useSpeechSynthesis.ts`** *(new, P2)* — wraps `window.speechSynthesis`, selects a `de-DE` voice, `speak(text, { rate })`. "Listen" button hidden when no German voice is available (progressive enhancement).
- **Components**:
  - `SpeakingCard.vue` — presents the current item per mode + mic + optional listen.
  - `PronunciationFeedback.vue` — per-word red/amber/green highlights, the transcript Whisper heard, intelligibility/clarity/overall, "try again" / "next".
  - `SpeakingResults.vue` — end-of-session summary (avg scores, trouble words, items to revisit); mirrors `ResultsView`.
- **`src/views/HomeView.vue`** — add a "Speaking" tile + due-count entry point; add the nav route.
- **`src/services/api.ts`** — add `apiPronounce(blob, language?)` returning the typed pronounce payload (parallels `apiTranscribe`).

### 7. LLM coaching tip *(P2)*

`pronunciationTip(target, transcript, troubleWords)` in `src/services/llm.ts`, reusing `completeShort`. Returns one short learner-friendly note on likely sound issues (e.g. *"your `ü` and `ch` weren't clearly recognized"*). Shown beneath the per-word feedback; gated by a setting (mirrors `correctionsEnabled`).

## Data model additions — `src/types/index.ts`

```ts
interface PronounceWord { word: string; start: number; end: number; probability: number }
interface PronounceResponse { text: string; words: PronounceWord[]; segments: { avg_logprob: number; no_speech_prob: number }[] }

type WordStatus = 'good' | 'shaky' | 'missed' | 'wrong'
interface ScoredWord { target: string; status: WordStatus; spoken?: string; probability?: number }
interface PronunciationResult {
  itemId: string; target: string; transcript: string
  perWord: ScoredWord[]
  intelligibility: number; clarity: number; overall: number; quality: number
  troubleWords: string[]; attemptedAt: string
}

interface SpeakingItem { id: string; german: string; english?: string; source: 'sentence' | 'phrase' }
interface SpeakingSession {
  id: string; items: SpeakingItem[]; currentIndex: number
  results: PronunciationResult[]; status: 'active' | 'completed' | 'abandoned'
  startedAt: string; completedAt: string | null
}
interface PronunciationMastery { itemId: string; interval: number; repetition: number; efactor: number; dueDate: string; lastScore: number }
```

## Phasing

- **P1 (core, shippable)**: `whisper.ts` extraction, `pronounce` route, `pronunciation.ts` scorer, generalized `sm2`, `speaking` store, `useAudioRecorder`, `SpeakingView` + `SpeakingCard` + `PronunciationFeedback` + `SpeakingResults`, Home tile/route, `apiPronounce`.
- **P2**: `useSpeechSynthesis` model audio; `pronunciationTip` LLM coaching.
- **P3**: adaptive item weighting from accumulated `troubleWords` / low-score history.

## Testing

- **Unit** (`vitest`): `pronunciation.ts` — perfect read, dropped word, substituted word, extra word, ß/umlaut equivalence, matched-but-low-probability → `shaky`, empty transcript; `speaking` store; generalized `spacedRepetition`; `whisper.ts`; `pronounce` route (mock `Bun.spawn` + a sample whisper JSON fixture).
- **Component**: `SpeakingView`, `SpeakingCard`, `PronunciationFeedback`, `SpeakingResults`.
- **E2E** (`playwright`): `tests/e2e/speaking.spec.ts` — mock `/api/pronounce`, navigate to `/speaking`, run an item, assert per-word feedback + score, complete a session, see results.

## Risks & mitigations

- **Whisper too forgiving** → score feels easy. Mitigation: clarity (per-word probability) penalizes mumbling even when words are recognized; thresholds tunable.
- **mlx_whisper JSON shape drift** across versions. Mitigation: defensive parsing in `pronounce.ts`, covered by a fixture test; fall back to `{ text }` with empty `words` if word data is absent.
- **No German `speechSynthesis` voice** on some OSes. Mitigation: feature-detect and hide "listen" (P2 is optional anyway).
- **Microphone permission / transcription failure** — reuse the existing error states from the voice-input flow.
