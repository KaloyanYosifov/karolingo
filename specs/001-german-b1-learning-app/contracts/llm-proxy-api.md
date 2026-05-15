# Contract: LLM Proxy API

The Bun backend proxy exposes these endpoints on the same origin as the Vue dev server. In development, Vite proxies `/api/*` to the Bun server (port 3001).

---

## POST /api/chat

Proxies chat completion requests to the local LLM at `http://localhost:6003/v1/chat/completions`.

### Request

```json
{
  "model": "good-MOE",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "stream": true,
  "temperature": 0.7,
  "max_tokens": 1024
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| model | string | yes | Always `"good-MOE"` |
| messages | Message[] | yes | OpenAI-format message array |
| stream | boolean | no | Enable streaming response (default: `true`) |
| temperature | number | no | 0.0–2.0 (default: `0.7`) |
| max_tokens | number | no | Max response tokens (default: `1024`) |

### Response (streaming)

Server-Sent Events stream. Each chunk:

```
data: {"id":"...","choices":[{"delta":{"content":"token"},"index":0}]}
```

Final chunk:

```
data: [DONE]
```

### Response (non-streaming)

```json
{
  "id": "...",
  "choices": [
    {
      "message": { "role": "assistant", "content": "..." },
      "finish_reason": "stop"
    }
  ]
}
```

### Errors

| Status | Meaning |
|--------|---------|
| 502 | LLM server unreachable |
| 504 | LLM server timeout (>30s) |
| 400 | Invalid request body |

---

## POST /api/extract

Fetches a URL and extracts readable text content.

### Request

```json
{
  "url": "https://www.spiegel.de/some-article"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| url | string | yes | Valid HTTP(S) URL to fetch and parse |

### Response

```json
{
  "title": "Article Title",
  "content": "Extracted plain text content of the article...",
  "excerpt": "First ~200 characters of content"
}
```

### Errors

| Status | Meaning |
|--------|---------|
| 400 | Missing or invalid URL |
| 502 | Target URL unreachable or returned error |
| 422 | Could not extract readable content from page |

### Constraints

- Max response body from target URL: 5MB
- Request timeout to target URL: 15 seconds
- Only HTTP and HTTPS protocols accepted
- URL is validated before fetching (no file://, javascript://, etc.)

---

## POST /api/extract-text

Extracts sentences and vocabulary from plain text using the LLM.

### Request

```json
{
  "text": "Paste of article or content text...",
  "focusAreas": ["vocabulary", "sentences", "phrases"]
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| text | string | yes | Plain text content to extract from |
| focusAreas | string[] | no | What to extract (default: all three) |

### Response

```json
{
  "words": [
    {
      "german": "die Besprechung",
      "english": "meeting",
      "partOfSpeech": "noun",
      "gender": "die",
      "exampleSentence": "Die Besprechung dauert eine Stunde.",
      "exampleTranslation": "The meeting takes one hour.",
      "category": "work"
    }
  ],
  "sentences": [
    {
      "english": "The meeting takes one hour.",
      "german": "Die Besprechung dauert eine Stunde.",
      "grammarFocus": "Akkusativ"
    }
  ],
  "phrases": [
    {
      "german": "Lass mal gut sein",
      "literalTranslation": "Let it be good",
      "meaning": "Let it go / Drop it",
      "usageContext": "Casual conversation, telling someone to stop worrying",
      "category": "reactions"
    }
  ]
}
```

### Notes

This endpoint sends the text to the LLM with a structured extraction prompt. The LLM response is parsed into typed objects. If the LLM returns malformed JSON, the server retries once with a stricter prompt before returning a 422 error.
