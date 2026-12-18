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

Voice input and speaking scores use `mlx_whisper` (Apple Silicon). Install it with
`uv tool install mlx-whisper`. The first run downloads the speech model.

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

### Lint with [ESLint](https://eslint.org/)

```sh
bun lint
```
