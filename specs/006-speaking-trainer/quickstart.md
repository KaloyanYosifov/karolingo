# Quickstart & Compliance: Read-Aloud Speaking Trainer

## Run locally

```sh
bun install
bun run server      # Bun proxy on :3001 (needs mlx_whisper on the host)
bun dev             # Vite dev server on :5173
```

Open `http://localhost:5173`, click **Speaking** on the home screen (or visit `/speaking`).

## Smoke test (manual, end-to-end)

1. From Home, confirm a **Speaking** tile with a due count and a start action.
2. Start a session → a German line is shown (shadowing mode).
3. Tap the mic, read the line aloud clearly, stop.
4. Within ~5s, see: the transcript heard, per-word red/amber/green marks, and an overall 0–100 score.
5. Omit a word on a retry → that word shows as **missed**.
6. Finish all items → session summary shows average score, trouble words, items to revisit.
7. Return to Home → due count reflects the session (poorly-read items due sooner).
8. (P2) Tap **listen** to hear a model; toggle the coaching-tip setting and confirm a tip appears.

## Automated verification

```sh
bun test:unit                # vitest (unit + component + server)
bun run test:e2e             # playwright (tests/e2e/speaking.spec.ts)
bun lint && bun run type-check
```

## Compliance Matrix (FR/SC → verification)

| Req | Verification |
|-----|--------------|
| FR-001 content from sentences+phrases | `speaking.test.ts` (selectItems pulls both sources) |
| FR-002 record reusing voice flow | `useAudioRecorder.spec.ts`; `e2e/speaking.spec.ts` |
| FR-003 per-word verdicts | `pronunciation.test.ts` (match/shaky/wrong/missed) |
| FR-004 show transcript | `PronunciationFeedback.test.ts` |
| FR-005 overall 0–100 blended | `pronunciation.test.ts` (scoreAttempt) |
| FR-006 ß/umlaut/punct equivalence | `pronunciation.test.ts` (normalization cases) |
| FR-007 retry / next | `SpeakingView.test.ts`; e2e |
| FR-008 session + summary | `SpeakingView.test.ts`, `SpeakingResults.test.ts` |
| FR-009 SR scheduling | `spacedRepetition.test.ts`, `speaking.test.ts` (quality→sm2) |
| FR-010 prioritize due/weak | `speaking.test.ts` (selectItems ordering) |
| FR-011 Home due count | `HomeView.test.ts` |
| FR-012 persistence | `speaking.test.ts` (persist serializer round-trip) |
| FR-013 shadowing/recall modes | `SpeakingCard.test.ts`, `SpeakingView.test.ts` |
| FR-014 model audio, hidden w/o voice | `useSpeechSynthesis.spec.ts` (P2) |
| FR-015 coaching tip, gated | `llm` tip test + setting gate (P2) |
| FR-016 intelligibility framing in UI | `PronunciationFeedback.test.ts` (disclaimer text) |
| FR-017 error/permission/empty handling | `pronounce.test.ts`, `useAudioRecorder.spec.ts`, `pronunciation.test.ts` (empty transcript) |
| SC-001 feedback < 5s | manual smoke (Whisper-bound); e2e asserts feedback renders |
| SC-002 perfect=100%, omit=missed | `pronunciation.test.ts` |
| SC-003 complete session to summary | `e2e/speaking.spec.ts` |
| SC-004 poor reads due sooner | `speaking.test.ts` (due-date comparison) |
| SC-005 Home due count accuracy | `HomeView.test.ts`, e2e |
| SC-006 graceful degradation | `useSpeechSynthesis.spec.ts`, `pronounce.test.ts`, `useAudioRecorder.spec.ts` |
