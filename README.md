# german-b1-app

## Run locally

1. Install the dependencies: `bun install`
2. Make sure the [Claude Code CLI](https://code.claude.com) is installed (`claude --version`).
3. Give the server access to Claude. Do one of these:
   - Run `claude setup-token`, then put the token in `.env` as `CLAUDE_CODE_OAUTH_TOKEN` (see `.env.example`).
   - Or sign in to Claude Code on this machine with `claude` and `/login`.
4. Start the API server: `bun run server` (port 3001).
5. In a second terminal, start the frontend: `bun dev`, then open http://localhost:5173.

All AI features (chat, corrections, word lookup, import, pronunciation tips) go through
`/api/chat` and `/api/extract-text`. The server runs `claude -p` with no tools, so each
request is one plain model call. Set `LLM_MODEL` and `LLM_EFFORT` in `.env` to change
the model or the speed.

Voice input and speaking scores use `mlx_whisper`, so they work only on a Mac with Apple
Silicon. Install it with `uv tool install mlx-whisper`. The first run downloads the speech
model. If the server cannot find `mlx_whisper`, `/api/health` reports `voice: false` and
the app hides the microphone, the Speak buttons and the Speaking pages.

## Saved data

The browser keeps the flashcard, chat, phrases and settings stores in `localStorage` and
sends each store to the server as one JSON snapshot. The server keeps the snapshots in the
`state_snapshots` table of `app.db`. Each save gets a random id and names the id that it
starts from. A save from an old snapshot gets `409`, and the server copy wins. For each store, the server keeps the last snapshot of each day for 30 days.

The server keeps `app.db` in `DATA_DIR`. Without `DATA_DIR`, it uses `server/data`.

### Export and import

In Settings, "Export backup" downloads all four stores as one `german-b1-backup-<date>.json` file.
"Import and replace" reads such a file and replaces the data on all devices.

### After a database restore

If you put an old `app.db` back, the server does not know the ids of later saves. A browser
with such an id keeps a copy of its data, loads the server data and shows a notice. To use the
copy instead, click "Export the copy from before the restore" in Settings and import the file.

### Restore an older snapshot

1. List the snapshots of a store: `bun server/scripts/restoreState.ts flashcard`
2. Save one of them again as the newest version: `bun server/scripts/restoreState.ts flashcard <version>`

The keys are `flashcard`, `chat`, `phrases` and `settings`. Set the same `DATA_DIR` as the server.

## Production image

The image serves the built app and the API on port 3001, and contains the Claude CLI.

```sh
docker buildx build --platform linux/arm64 -t karolingo:test --load .
```

The image sets these variables:

- `STATIC_DIR=/app/dist`: the server sends the built app for each path outside `/api/`.
  Without `STATIC_DIR`, the server answers only `/api/` and Vite serves the app.
- `DATA_DIR=/data`: mount a volume here.

The image has no Whisper, so voice features are hidden.

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
bun install
```

### Compile and Hot-Reload for Development

```sh
bun dev
```

### Type-Check, Compile and Minify for Production

```sh
bun run build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
bun test:unit
```

### Run Server Tests with `bun test`

The tests in `tests/bun` need `bun:sqlite` and `Bun.file`, so Vitest does not run them.

```sh
bun run test:server
```

### Lint with [ESLint](https://eslint.org/)

```sh
bun lint
```
