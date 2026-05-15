# Research: German B1 Interactive Learning App

**Date**: 2026-05-15 | **Spec**: `specs/001-german-b1-learning-app/spec.md`

---

## 1. Vue 3 + Bun Project Setup

### Decision
Use `bun create vue@latest` with TypeScript, Vue Router, and Pinia selected during scaffolding. Vite remains the bundler (it is the default with `create-vue`). Bun serves as the runtime and package manager only.

### Rationale
`create-vue` is the official scaffolding tool maintained by the Vue team. It produces a Vite-based project with proper `tsconfig.json` defaults (`strict: true`, `moduleResolution: "bundler"`). Bun is a drop-in replacement for npm/yarn — significantly faster installs and native TypeScript support — but Vite handles the actual dev server and build. This is the most stable and well-supported combination in 2026.

**Recommended folder structure** for this medium-sized SPA:

```
src/
├── assets/            # Static images, fonts, global CSS
├── components/        # Reusable UI components
│   ├── common/        # Buttons, modals, word tiles
│   ├── exercises/     # Sentence builder, matching, fill-blank
│   └── chat/          # AI conversation UI
├── composables/       # Shared reactive logic (useFlashcards, useTimer, etc.)
├── router/            # Vue Router config
├── services/          # LLM client, content extractor, storage wrappers
├── stores/            # Pinia stores
├── types/             # TypeScript interfaces (Exercise, Word, Phrase, etc.)
├── views/             # Page-level components (HomeView, ExerciseView, ChatView)
├── data/              # Seed JSON files (vocabulary, phrases, sentences)
├── App.vue
└── main.ts
```

**Key tsconfig settings**: `"strict": true`, `"target": "ESNext"`, `"moduleResolution": "bundler"`, path alias `"@/*": ["./src/*"]`.

### Alternatives Considered
- **Nuxt 3**: Overkill — adds SSR/SSG complexity we do not need for a purely local SPA.
- **Manual Vite setup** (no scaffolding): More control but slower to start; `create-vue` already produces a clean, minimal project.
- **Bun as bundler** (replacing Vite): Bun's bundler is maturing but lacks Vite's plugin ecosystem (`@vitejs/plugin-vue`, HMR). Not worth the risk.

---

## 2. OpenAI-Compatible API for Local LLM

### Decision
Use a thin Bun backend proxy (`Bun.serve()`) that forwards requests to `http://localhost:6003`. The Vue frontend calls `/api/chat` on the same origin; Vite's dev proxy routes it to the Bun server. Use raw `fetch` with streaming (`ReadableStream`) rather than the `openai` npm package.

### Rationale
**Why a proxy instead of direct browser calls:**
- The LLM server at `localhost:6003` may not send CORS headers (`Access-Control-Allow-Origin`). We cannot control its configuration.
- The `openai` npm package requires `dangerouslyAllowBrowser: true` for browser usage, which is a code smell even when no real API key is at risk — it also sends headers like `x-stainless-arch` that cause CORS preflight failures with many OpenAI-compatible servers.
- A proxy lets us add error handling, timeout control, and request sanitization in one place.

**Why raw `fetch` over the `openai` npm package:**
- The `openai` package adds ~50KB and is designed for Node.js. For a single endpoint (`POST /v1/chat/completions`), raw fetch with `model: "good-MOE"` is trivial to implement and avoids dependency weight.
- Streaming via `response.body.getReader()` works natively in the browser when proxied.

**Bun proxy shape** (~20 lines):

```ts
Bun.serve({
  port: 3001,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/v1/")) {
      return fetch(`http://localhost:6003${url.pathname}`, {
        method: req.method,
        headers: { "Content-Type": "application/json" },
        body: req.body,
      });
    }
    return new Response("Not found", { status: 404 });
  },
});
```

Vite dev config proxies `/api` to this server. In production, both are served from one process or via a reverse proxy.

### Alternatives Considered
- **Direct browser-to-LLM calls**: Blocked by CORS unless the LLM server is configured to allow it. Fragile assumption.
- **`openai` npm package with `dangerouslyAllowBrowser`**: Works if CORS is solved, but adds unnecessary dependency and header issues.
- **Vercel AI SDK (`@ai-sdk/openai-compatible`)**: Nice streaming utilities, but heavy dependency for a single local endpoint.

---

## 3. Spaced Repetition Algorithm for Flashcards

### Decision
Implement SM-2 (SuperMemo 2) directly — no library dependency. The algorithm is ~30 lines of TypeScript.

### Rationale
SM-2 is the industry standard used by Anki and is well-documented. It requires only three values per card: `interval` (days until next review), `repetition` (count of consecutive correct recalls), and `efactor` (easiness factor, starting at 2.5). The quality rating is 0-5. This fits perfectly in a JSON object stored in localStorage.

**Core algorithm:**

```ts
interface FlashcardSR {
  interval: number;     // days until next review
  repetition: number;   // consecutive correct count
  efactor: number;      // easiness factor (min 1.3, default 2.5)
  dueDate: string;      // ISO date string
}

function sm2(card: FlashcardSR, quality: number): FlashcardSR {
  // quality: 0-5 (0=blackout, 3=correct-hard, 5=perfect)
  let { interval, repetition, efactor } = card;

  if (quality >= 3) {
    if (repetition === 0) interval = 1;
    else if (repetition === 1) interval = 6;
    else interval = Math.round(interval * efactor);
    repetition++;
  } else {
    repetition = 0;
    interval = 1;
  }

  efactor = Math.max(1.3,
    efactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  );

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + interval);

  return { interval, repetition, efactor, dueDate: dueDate.toISOString() };
}
```

**Quality scale (simplified to 4 buttons for UX):**
- Again (0) — complete failure
- Hard (3) — correct but difficult
- Good (4) — correct with slight hesitation
- Easy (5) — instant recall

### Alternatives Considered
- **`supermemo` npm package**: Clean TypeScript implementation of SM-2, but it is literally 30 lines of code — no need for a dependency.
- **FSRS (`ts-fsrs`)**: More modern algorithm (used by Anki v24+), better accuracy, but more complex to implement and harder to debug. Overkill for a first version.
- **Leitner system**: Simpler (box-based), but less optimal intervals. SM-2 is barely more complex and produces better retention.

---

## 4. B1 German Sentence/Vocabulary Seed Data

### Decision
Seed the app with ~500 vocabulary items and ~200 sentences across 8 thematic categories, stored as typed JSON files in `src/data/`. Use the Goethe B1 word list as the authoritative source for vocabulary selection.

### Rationale
B1 level corresponds to ~2,500-3,000 cumulative words. A starter set of 500 high-frequency B1-specific words (beyond A1/A2) gives meaningful coverage. The Goethe-Institut B1 exam vocabulary list is the de facto standard.

**Categories and data shape:**

| Category | Examples |
|----------|---------|
| Daily Life & Routines | aufstehen, frühstücken, der Haushalt, die Wohnung |
| Travel & Transport | der Flughafen, die Fahrkarte, die Haltestelle, umsteigen |
| Work & Career | der Beruf, das Gehalt, sich bewerben, die Besprechung |
| Food & Dining | die Speisekarte, bestellen, die Rechnung, das Trinkgeld |
| Health & Body | der Arzt, das Rezept, die Krankheit, sich erholen |
| Opinions & Feelings | meiner Meinung nach, enttäuscht, begeistert, zustimmen |
| Shopping & Money | der Rabatt, das Angebot, umtauschen, die Quittung |
| Social & Relationships | sich verabreden, der Nachbar, die Einladung, sich streiten |

**Data type shape:**

```ts
interface Word {
  id: string;
  german: string;
  english: string;
  partOfSpeech: "noun" | "verb" | "adjective" | "adverb" | "preposition" | "conjunction";
  gender?: "der" | "die" | "das";    // nouns only
  plural?: string;                    // nouns only
  exampleSentence: string;
  exampleTranslation: string;
  category: string;
  level: "B1";
}

interface Sentence {
  id: string;
  english: string;
  german: string;
  words: string[];          // word IDs used in this sentence
  distractors: string[];    // extra word IDs for sentence builder
  category: string;
  grammarFocus?: string;    // e.g., "Nebensatz", "Konjunktiv II"
}
```

### Alternatives Considered
- **LLM-generated seed data**: Useful for expansion later, but initial seed should be human-verified against the Goethe B1 list for accuracy.
- **Importing from existing open datasets** (e.g., Tatoeba, Wiktionary): Good supplementary source but requires significant cleaning and B1-level filtering.
- **Starting smaller (~100 words)**: Too little content for meaningful exercise variety. 500 words across 8 categories gives ~60 per category.

---

## 5. URL Content Fetching and Text Extraction

### Decision
Fetch URLs through the Bun backend proxy (same one used for LLM calls), then parse the HTML on the server side using `@mozilla/readability` + a DOM implementation. Return extracted text to the frontend.

### Rationale
**The browser cannot fetch arbitrary URLs** due to CORS. Most websites do not set `Access-Control-Allow-Origin` headers, so `fetch('https://spiegel.de/article')` from the browser will fail. This is a hard constraint — no client-side workaround exists without a proxy.

**Server-side extraction flow:**

1. Frontend sends `POST /api/extract` with `{ url: "https://..." }`
2. Bun proxy fetches the URL (no CORS restrictions server-side)
3. Parse HTML with `@mozilla/readability` (the engine behind Firefox Reader View) using the `linkedom` package as a lightweight DOM implementation for Bun (lighter than jsdom)
4. Return `{ title, textContent, excerpt }` to the frontend
5. Frontend can then use the extracted text to generate exercises via the LLM

**Why Readability.js**: Battle-tested (powers Firefox Reader View), handles messy real-world HTML, extracts just the article content (strips nav, ads, sidebars), ~15KB, no heavy dependencies.

### Alternatives Considered
- **Client-side CORS proxy services** (corsproxy.io, allorigins): Introduces external dependency for a local-first app. Defeats the offline-capable design goal.
- **Browser-only with `DOMParser`**: Works for parsing HTML, but cannot fetch cross-origin HTML in the first place.
- **Puppeteer/Playwright for JS-rendered pages**: Heavy dependency (~100MB+). Readability handles 90%+ of article pages. Can be added later if needed.

---

## 6. Vue State Management

### Decision
Use Pinia for global application state (exercise progress, flashcard decks, chat histories, app settings). Use composables for encapsulated, reusable logic that does not need global access (timer, drag-and-drop, animations).

### Rationale
This app has **multiple distinct state domains** that are consumed across many views: flashcard decks with SR data, exercise progress and error tracking, per-agent chat histories, colloquial phrase library state, and user settings. While composables with module-level `ref()` can technically handle shared state, Pinia provides:

- **Vue DevTools integration**: Critical for debugging state across exercise types and chat agents. You can inspect stores, time-travel through mutations.
- **Structured persistence**: The `pinia-plugin-persistedstate` plugin provides automatic localStorage sync with zero boilerplate — just add `persist: true` to any store. This is essential since all data lives in localStorage.
- **Clear separation**: Each domain gets its own store file (`useFlashcardStore`, `useChatStore`, `useExerciseStore`, `useSettingsStore`), making the codebase navigable.

The overhead of Pinia is minimal (~1.5KB gzipped) and it ships with `create-vue` scaffolding.

**Store map:**

| Store | Persisted | Purpose |
|-------|-----------|---------|
| `useExerciseStore` | Yes | Current session, progress, error tracking |
| `useFlashcardStore` | Yes | Decks, cards, SR metadata, due dates |
| `useChatStore` | Yes | Per-agent histories, agent personas, mistake logs |
| `usePhraseStore` | Yes | Bookmarked phrases, practice history |
| `useSettingsStore` | Yes | UI preferences, exercise config |

### Alternatives Considered
- **Composables only (no Pinia)**: Viable for tiny apps, but managing persistence, devtools debugging, and cross-component state for 5+ domains manually would recreate Pinia poorly.
- **Vuex**: Legacy. Pinia is its official successor with better TypeScript support and simpler API.
- **VueUse `useStorage` composable alone**: Good for individual values, but lacks store structure for complex interdependent state.

---

## 7. LLM Agent Memory Patterns

### Decision
Store per-agent memory as structured JSON in localStorage via a dedicated Pinia store (`useChatStore`). Each agent has its own conversation history array and a summarized context object. Use a sliding window + summary approach to stay within LLM context limits.

### Rationale
The app has multiple AI agents (e.g., strict grammar teacher, casual conversation partner, exam prep tutor), each requiring separate memory. Since everything is local and single-user, localStorage is the right persistence layer — no vector DB or cloud service needed.

**Memory structure per agent:**

```ts
interface AgentMemory {
  agentId: string;
  persona: string;             // system prompt defining personality
  conversationHistory: Message[];  // full recent history
  summary: string;             // LLM-generated summary of older conversations
  mistakeLog: MistakeEntry[];  // tracked grammar/vocab errors
  totalMessages: number;
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
}

interface MistakeEntry {
  mistake: string;
  correction: string;
  rule: string;
  timestamp: string;
  reviewedCount: number;
}
```

**Sliding window + summary strategy:**

1. Keep the last 40 messages in full `conversationHistory`
2. When history exceeds 40 messages, send the oldest 20 to the LLM with a prompt: "Summarize these conversation highlights, noting key mistakes and topics discussed"
3. Prepend the summary to the system prompt on each request: `[persona] + [summary of past conversations] + [recent mistake patterns] + [last 40 messages]`
4. This keeps the context payload under ~4K tokens of memory overhead per request

**Mistake tracking** is automatic: when the AI corrects a user error, the correction is parsed and added to `mistakeLog`. Mistakes with low `reviewedCount` are injected into exercise generation prompts to reinforce weak areas.

All agent data persists via `pinia-plugin-persistedstate`. Each agent's data is keyed separately so clearing one agent's history does not affect others.

### Alternatives Considered
- **Vector database (ChromaDB, Qdrant)**: Powerful semantic search, but requires a separate server process. Overkill for single-user local app with ~hundreds of messages per agent.
- **IndexedDB instead of localStorage**: Better for large data volumes (localStorage caps at ~5-10MB). Worth migrating to if users accumulate months of history, but localStorage is simpler to start with and Pinia plugins support it natively.
- **No summarization (keep full history)**: Works until context window is exceeded. The `good-MOE` model's context limit is unknown, so a sliding window with summaries is a safe default.
- **Markdown file-based memory**: Interesting pattern for desktop apps (Obsidian-style), but adds filesystem complexity when localStorage is sufficient.
