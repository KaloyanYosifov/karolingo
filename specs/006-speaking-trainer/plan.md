# Implementation Plan: Read-Aloud Speaking Trainer

**Branch**: `006-speaking-trainer` | **Date**: 2026-06-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-speaking-trainer/spec.md`

**Design source of truth**: `docs/specs/2026-06-24-speaking-trainer-design.md`

## Summary

Add a Speaking practice mode to the German B1 app. The learner reads a German target line (from existing sentences + colloquial phrases) aloud; the Bun server transcribes via `mlx_whisper` with per-word probabilities; a pure client scorer aligns spoken-vs-target and blends **intelligibility** (target words recognized) with **clarity** (per-word Whisper confidence) into per-word red/amber/green feedback and a 0–100 score mapped to an SM-2 quality for spaced-repetition scheduling. Two modes (shadowing / recall). P1 ships the core loop; P2 adds model-audio playback + an LLM coaching tip; P3 adds adaptive item weighting.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Vue 3 Composition API; Bun runtime for the server

**Primary Dependencies**: Vue 3, Vue Router, Pinia + pinia-plugin-persistedstate (all already present). Server: `Bun.serve`, `Bun.spawn` → `mlx_whisper` (host binary). No new npm/Bun packages.

**Storage**: Browser localStorage via Pinia persisted stores, with best-effort `apiPersist` mirror to the existing SQLite DB (matches current app convention)

**Testing**: Vitest + Vue Test Utils (unit/component), Playwright (e2e). Server routes tested with mocked `Bun.spawn`.

**Target Platform**: Local web SPA + Bun proxy on `localhost`; macOS host providing `mlx_whisper` and (optionally) `speechSynthesis` voices

**Project Type**: Web application (Vue SPA front end + thin Bun back end), single repo

**Performance Goals**: Per-word feedback within ~5s of finishing speaking under normal conditions (dominated by Whisper inference); UI interactions 60fps; alignment/scoring O(n·m) over short token sequences (a single sentence), negligible cost

**Constraints**: Offline/local only; no auth; `/api/pronounce` enforces existing mime allow-list and a 10 MB audio cap; transcription bounded by `WHISPER_TIMEOUT_MS`; bounded result sets (one session, N items)

**Scale/Scope**: Single local learner. ~1 new server route + 1 server util, 1 pure client service, 1 store, 2 composables, 1 view + 3 components, Home tile, type additions. v1 German-only.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Security-First**: ✅ `/api/pronounce` validates content-type (multipart), enforces the existing mime allow-list and 10 MB size cap (DoS input-size limit per Security & Dependency Requirements), and writes audio to a per-request `/tmp` file cleaned in `finally`. No secrets, no auth surface (local app, existing CORS allow-list reused). Subprocess args are fixed flags + a server-generated temp path (no user-controlled shell). Language input is validated against an allow-list (reuses transcribe pattern).
- **II. Performance**: ✅ Alignment is Needleman–Wunsch over single-sentence token counts (tiny n·m); no N+1 (no per-item DB loops in hot path); transcription is a bounded async subprocess with timeout; no unbounded caches/queues. Feedback latency budget stated in spec (SC-001).
- **III. Dependency Safety**: ✅ Zero new dependencies. Reuses pinned, lockfile-committed packages and the already-installed host `mlx_whisper`.
- **IV. Test-First**: ✅ TDD workflow: scorer/store/route tests written before implementation; acceptance scenarios map to unit/component/e2e tests (see Testing in spec and quickstart compliance matrix).
- **V. Specification Compliance**: ✅ Each FR/SC maps to a test (compliance matrix in quickstart.md). Quickstart is an executable smoke test.

**Result**: PASS — no violations, Complexity Tracking not required.

## Project Structure

### Documentation (this feature)

```text
specs/006-speaking-trainer/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output (smoke test + compliance matrix)
├── contracts/
│   └── pronounce.md     # POST /api/pronounce contract
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── tasks.md             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
server/
├── index.ts                      # + register /api/pronounce route
├── utils/
│   └── whisper.ts                # NEW: runWhisper(path,{language,wordTimestamps}) extracted from transcribe
└── routes/
    ├── transcribe.ts             # refactor to call whisper util; behaviour unchanged ({ text })
    └── pronounce.ts              # NEW: POST /api/pronounce → { text, words[], segments[] }

src/
├── types/index.ts                # + PronounceWord, PronounceResponse, ScoredWord, PronunciationResult,
│                                 #   SpeakingItem, SpeakingSession, PronunciationMastery, WordStatus
├── services/
│   ├── pronunciation.ts          # NEW (pure): normalizeToken, align, scoreAttempt + named constants
│   ├── spacedRepetition.ts       # generalize sm2()/isDue() to a minimal SR-record interface
│   ├── api.ts                    # + apiPronounce(blob, language?)
│   └── llm.ts                    # + pronunciationTip() (P2)
├── stores/
│   └── speaking.ts               # NEW: session, history, PronunciationMastery map, selectItems, recordResult, dueCount
├── composables/
│   ├── useAudioRecorder.ts       # NEW: MediaRecorder lifecycle extracted from VoiceInputButton
│   └── useSpeechSynthesis.ts     # NEW (P2): de-DE voice playback, feature-detected
├── components/
│   ├── chat/VoiceInputButton.vue # refactor to consume useAudioRecorder (no behaviour change)
│   └── speaking/
│       ├── SpeakingCard.vue      # NEW: presents item per mode + mic + optional listen
│       ├── PronunciationFeedback.vue # NEW: per-word highlights, transcript, scores, retry/next
│       └── SpeakingResults.vue   # NEW: session summary
├── views/
│   ├── SpeakingView.vue          # NEW: session orchestration, route /speaking
│   └── HomeView.vue              # + Speaking tile + due count
└── router/index.ts               # + /speaking route

tests/
├── unit/services/pronunciation.test.ts
├── unit/services/spacedRepetition.test.ts   # extend existing
├── unit/stores/speaking.test.ts
├── unit/composables/useAudioRecorder.spec.ts
├── unit/composables/useSpeechSynthesis.spec.ts        # P2
├── unit/server/pronounce.test.ts            # mock Bun.spawn + sample whisper JSON fixture
├── unit/server/whisper.test.ts
├── unit/components/speaking/{SpeakingCard,PronunciationFeedback,SpeakingResults}.test.ts
├── unit/views/SpeakingView.test.ts
└── e2e/speaking.spec.ts                      # mock /api/pronounce
```

**Structure Decision**: Reuse the existing single-repo web layout (`server/` thin Bun proxy + `src/` Vue SPA). New code follows current conventions: pure logic in `src/services` (testable like `exerciseEngine`/`frenzyEngine`/`spacedRepetition`), state in `src/stores` (persisted Pinia), HTTP kept thin in `server/routes` with shared helpers in `server/utils`.

## Complexity Tracking

No constitution violations — section intentionally empty.
