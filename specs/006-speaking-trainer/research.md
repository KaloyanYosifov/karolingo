# Research: Read-Aloud Speaking Trainer

**Date**: 2026-06-24 | **Spec**: `specs/006-speaking-trainer/spec.md`

All Technical Context unknowns are resolved below; no `NEEDS CLARIFICATION` remain.

## 1. Per-word transcription signal from mlx_whisper

**Decision**: Run `mlx_whisper` with `--word-timestamps True --output-format json`, then read the JSON output file and extract `segments[].words[]` (`{ word, start, end, probability }`) plus segment-level `avg_logprob` and `no_speech_prob`. Expose this from a new `/api/pronounce` route; keep `/api/transcribe` returning plain `{ text }`.

**Rationale**: `mlx_whisper` mirrors `openai-whisper` decoding and emits per-word `probability` when word timestamps are enabled — the granular signal that "approach B" requires. JSON output is stable and file-based, matching the existing temp-file pattern in `transcribe.ts`. Keeping a separate route avoids regressing the working chat transcription flow.

**Alternatives considered**:
- *Text-only diff (approach A)*: simpler, but discards per-word confidence — chosen as the fallback when word data is absent, not the primary signal.
- *Reuse `/api/transcribe` with a flag*: rejected to avoid changing the chat contract; the response shapes differ enough to warrant a dedicated route. Shared logic is extracted into `server/utils/whisper.ts` instead.

## 2. Spoken-vs-target alignment

**Decision**: Token-level Needleman–Wunsch global alignment over normalized tokens, classifying each target token as `match` / `substitution` / `deletion` (missed) and surfacing `insertion` (extra) spoken tokens. Normalization lowercases, strips punctuation, and treats `ß`≈`ss` and umlaut digraphs (`ü`≈`ue`, `ö`≈`oe`, `ä`≈`ae`) as equal.

**Rationale**: Read-aloud is a near-exact-match task, so global alignment is the right model (vs. local/substring). Sequences are a single sentence (small n·m), so cost is negligible. Normalization prevents false errors from orthographic equivalents and ASR casing/punctuation behavior.

**Alternatives considered**:
- *Set/bag-of-words overlap*: rejected — ignores order and can't distinguish a substitution from a drop+insert.
- *Levenshtein over characters*: rejected — we need word-level verdicts to map confidence and to drive trouble-word tracking.

## 3. Scoring model

**Decision**: `scoreAttempt` returns per-word status (`good` / `shaky` / `missed` / `wrong`), `intelligibility` (recognized target words ÷ total), `clarity` (mean probability of matched words), `overall` (0–100 weighted blend), `quality` (0–5 SM-2 mapping), and `troubleWords`. A matched word with `probability` below a threshold becomes `shaky`. All thresholds/weights are exported named constants.

**Rationale**: Two orthogonal failure modes — *not recognized* (intelligibility) and *recognized but unclear* (clarity) — must both influence the score, or mumbling that Whisper still decodes would score perfectly (the "too forgiving" risk). Named constants make the model tunable and unit-testable.

**Alternatives considered**:
- *Intelligibility only*: rejected — too forgiving, fails the spec's clarity goal.
- *Raw `avg_logprob` as the score*: rejected — not normalized or interpretable for a learner; used only as auxiliary segment context.

## 4. Spaced-repetition reuse

**Decision**: Generalize the existing `sm2()` / `isDue()` in `spacedRepetition.ts` to operate on a minimal SR-record interface (`{ interval, repetition, efactor, dueDate }`). Speaking items keep a `PronunciationMastery` record satisfying that interface; `Flashcard` already satisfies it, so existing callers are unchanged. `overall` → `quality` (0–5) feeds `sm2`.

**Rationale**: Avoids duplicating a validated algorithm and keeps one source of truth for scheduling. Minimal, behavior-preserving refactor (Principle III/V).

**Alternatives considered**:
- *Separate speaking-specific SR implementation*: rejected — duplication and drift risk.

## 5. Audio capture reuse

**Decision**: Extract the `MediaRecorder` lifecycle (start/stop, mime detection, elapsed timer, 60s auto-stop, stream cleanup) from `VoiceInputButton.vue` into `useAudioRecorder.ts`; both the chat button and the speaking view consume it. Add `apiPronounce(blob, language?)` paralleling `apiTranscribe`.

**Rationale**: The recording logic is identical; extraction is a reuse win that also shrinks an existing component (and improves it without scope creep, since we are already touching the recording path).

**Alternatives considered**:
- *Duplicate recording code in the speaking view*: rejected — divergence risk and violates simplicity.

## 6. Model-audio playback (P2)

**Decision**: Use the browser `window.speechSynthesis` API via `useSpeechSynthesis.ts`, selecting a `de-DE` voice with adjustable rate. Feature-detect available voices; hide the "listen" control when no German voice exists.

**Rationale**: Zero dependencies, no backend, native German voices on macOS. Progressive enhancement keeps the core loop working everywhere.

**Alternatives considered**:
- *Server-side TTS*: rejected — adds a dependency and backend complexity for a P2 nicety.

## 7. LLM coaching tip (P2)

**Decision**: Add `pronunciationTip(target, transcript, troubleWords)` reusing the existing `completeShort` LLM helper; gate display behind a setting (mirrors `correctionsEnabled`). The LLM reasons over the text diff only (the model is text-only).

**Rationale**: Reuses the existing OpenAI-compatible plumbing; the text-only model cannot hear audio, so the diff is the correct input. Gating respects user control and avoids latency when unwanted.

**Alternatives considered**:
- *Audio-input LLM judgement*: not possible with the local text-only `good-MOE` model.
