# Quickstart: German B1 Interactive Learning App

## Prerequisites

- **Bun** >= 1.1 (`curl -fsSL https://bun.sh/install | bash`)
- **Local LLM** running at `http://localhost:6003` with model `good-MOE` available (OpenAI-compatible API)

## Setup

```bash
# Install dependencies
bun install

# Start the Bun backend proxy (LLM + URL extraction)
bun run server

# In a separate terminal, start the Vue dev server
bun run dev
```

The app opens at `http://localhost:5173`. The Bun proxy runs on port `3001`. Vite proxies `/api/*` requests to the backend automatically.

## Verify It Works

1. **Home page** loads at `/` — you see a dashboard with a "Start Practice" button and stats
2. **Start a practice session** — click "Start Practice", complete 3 exercises (sentence-build, match, fill-blank appear in rotation)
3. **Check word meanings** — hover/tap on any German word tile to see its English meaning and grammar info
4. **Open AI Chat** — navigate to `/chat`, select an agent, send a message in German, verify the AI responds
5. **Review flashcards** — navigate to `/flashcards`, check that auto-generated cards from mistakes appear, review a card
6. **Browse phrases** — navigate to `/phrases`, browse categories, view phrase details
7. **Import content** — navigate to `/import`, paste a URL or text, verify extracted words/sentences appear
8. **Check persistence** — refresh the browser, verify your progress, chat history, and flashcards persist

## Environment Configuration

The LLM endpoint is configured in `server/config.ts`:

```ts
export const LLM_BASE_URL = "http://localhost:6003";
export const LLM_MODEL = "good-MOE";
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `bun run dev` | Start Vue dev server with HMR |
| `bun run server` | Start Bun backend proxy |
| `bun run build` | Production build |
| `bun run preview` | Preview production build |
| `bun run test` | Run Vitest test suite |
| `bun run lint` | Run ESLint |
| `bun run type-check` | Run vue-tsc type checking |
