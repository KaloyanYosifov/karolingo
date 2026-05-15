# Quickstart: Interactive AI Corrections

**Branch**: `002-interactive-ai-corrections` | **Date**: 2026-05-16

This guide is the smoke test for the corrections feature. Execute it top-to-bottom after implementation to verify the golden path.

## Prerequisites

- Local LLM server running at `http://localhost:6003` with model `good-MOE`
- Dev server running: `bun run dev`

---

## Scenario 1: Inline error highlighting in free-text chat

### Steps

1. Open `http://localhost:5173` and navigate to **Chat**
2. Select any agent (e.g. *Herr Streng*)
3. In the chat input, type: **`Ich habe ein Hunger seit gestern Abend.`**
   - Deliberate error: `ein Hunger` should be `einen Hunger` (accusative masculine)
4. Press Send

### Expected results

- The agent's conversational reply begins streaming within 3 s
- Within ~2 s of the reply completing, the sent message bubble re-renders with a highlighted span over **`ein Hunger`**
- Hovering (desktop) or tapping (mobile) the span opens a tooltip showing:
  - **Original**: *ein Hunger*
  - **Corrected**: *einen Hunger*
  - **Explanation**: accusative masculine article rule
  - **Category**: grammar
- The rest of the message (`Ich habe` and `seit gestern Abend.`) is plain text — not highlighted

---

## Scenario 2: No-error confirmation

1. In the same chat, send: **`Ich lerne Deutsch seit sechs Monaten.`** (correct sentence)

### Expected results

- Reply streams in normally
- The sent message bubble shows a subtle **"✓ No errors"** badge
- No highlighted spans

---

## Scenario 3: Correction summary panel

1. After sending at least one erroneous message (Scenario 1), click the **Correction Summary** button (top-right of the chat view)

### Expected results

- A panel opens showing errors grouped by category
- Under **Grammar**: *"ein Hunger → einen Hunger"* with count 1
- Closing the panel returns to the chat

---

## Scenario 4: One-click correction application

1. Hover the highlighted span from Scenario 1
2. Click **Apply correction**

### Expected results

- A new message bubble labelled **"✓ Corrected"** appears in the chat thread
- Its content is: `Ich habe einen Hunger seit gestern Abend.` (full sentence with correction applied)
- The bubble is visually distinct (e.g. different background or label)

---

## Scenario 5: Exercise chat panel on failure

1. Navigate to **Exercises** and start a sentence-builder session
2. Deliberately submit a wrong answer for any exercise
3. On the Results screen, observe the failed exercise entry

### Expected results

- Below the results summary, a **"Chat with AI"** section is visible
- Send: **`Warum war meine Antwort falsch?`**
- The AI responds with an explanation that references the specific exercise (the prompt and the correct answer)
- The conversation is contextual — further follow-up questions (e.g. *"Kannst du ein Beispiel geben?"*) are answered with continuity

---

## Scenario 6: Graceful degradation (LLM corrections unavailable)

1. Stop the local LLM server
2. Send a German message in chat

### Expected results

- The conversational reply shows: `[AI unavailable — please check your local LLM connection]` (existing behaviour)
- No correction highlights appear
- No error is surfaced to the user (no red banners, no broken UI)

---

## All scenarios passed?

The feature is ready for the compliance gate. Map each scenario to its FR/SC in the requirements checklist.
