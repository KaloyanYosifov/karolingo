# Contract: Correction Payload JSON Schema

**Feature**: Interactive AI Corrections
**Version**: 1.0.0
**Date**: 2026-05-16

## Overview

The `analyzeCorrections()` service function sends a non-streaming POST to `/api/chat` (the existing Bun proxy) with a system prompt that enforces this exact JSON structure. The proxy forwards the payload unchanged to the LLM. The client parses and validates the response.

## Request

**Endpoint**: `POST /api/chat` (existing proxy)

**System prompt** (injected by `analyzeCorrections`, not user-visible):

```
You are a German language correction engine.
Analyse the LEARNER TEXT below and return ONLY valid JSON — no prose, no markdown fences, no explanation outside the JSON.

JSON schema (respond with this exact structure):
{
  "errors": [
    {
      "original": "<exact erroneous substring from LEARNER TEXT>",
      "corrected": "<correct German form>",
      "explanation": "<1-2 sentence grammar or vocabulary rule>",
      "category": "<grammar|vocabulary|word-order|spelling>",
      "startIndex": <integer, inclusive char offset>,
      "endIndex": <integer, exclusive char offset>
    }
  ],
  "hasErrors": <true|false>,
  "overallFeedback": "<one encouraging sentence>"
}

If there are no errors, return exactly:
{"errors":[],"hasErrors":false,"overallFeedback":"..."}

Return ONLY the JSON object. Nothing else. No markdown. No prose.

LEARNER TEXT: {userText}
```

**Request options**: `temperature: 0.0`, `max_tokens: 512`, `stream: false`

## Response

### Success (HTTP 200)

The LLM's `choices[0].message.content` is expected to be a JSON string conforming to the schema below.

```json
{
  "errors": [
    {
      "original": "ein Hunger",
      "corrected": "einen Hunger",
      "explanation": "'Hunger' is a masculine noun. In the accusative case (direct object), the indefinite article becomes 'einen'.",
      "category": "grammar",
      "startIndex": 8,
      "endIndex": 18
    }
  ],
  "hasErrors": true,
  "overallFeedback": "Good attempt — just one article to fix!"
}
```

### No errors found

```json
{
  "errors": [],
  "hasErrors": false,
  "overallFeedback": "Perfekt! Your sentence is grammatically correct."
}
```

## Client Validation Rules

The client (`analyzeCorrections` in `src/services/llm.ts`) performs these checks before returning the payload:

| Check | Action on failure |
|-------|-------------------|
| Response is valid JSON | Retry once, then return `null` |
| `errors` is an array | Return `null` |
| `hasErrors` is boolean | Coerce from `errors.length > 0` |
| `overallFeedback` is non-empty string | Default to `""` |
| Each `error.startIndex >= 0` | Discard that error entry |
| Each `error.endIndex > startIndex` | Discard that error entry |
| `error.original` matches `content.slice(start, end)` | Attempt `indexOf` re-location; discard if not found |

Returning `null` is the contract for "corrections unavailable" — the UI renders no highlights and no error indicator.

## Retry Protocol

On JSON parse failure:
1. Append a second user message: `"Your previous response was not valid JSON. Respond with ONLY the JSON object, nothing else."`
2. Retry once with the same options
3. If still invalid, return `null`

Maximum 2 LLM calls per user message for the corrections path.
