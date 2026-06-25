# PWA: Installable + Offline Review — Design

**Date:** 2026-06-25
**Status:** Approved design, pending implementation plan

## Goal

Make the German B1 app an installable PWA that boots with no network and keeps
the review/browse features fully usable offline. AI features (LLM chat, exercise
generation, import/extract, voice transcription) remain online-only but degrade
gracefully.

## Context

- **Frontend:** Vue 3 + Vite. State in Pinia, persisted to `localStorage`.
- **Backend:** Bun server exposing `/api/*` (chat, flashcards, exercises, dict,
  transcribe, pronounce). Depends on a server-side DB and a local LLM.
- **Key property:** The client is the source of truth. Stores hold full state in
  `localStorage`; the server DB is a *best-effort mirror* written via
  fire-and-forget `apiPersist` (see `src/services/api.ts`). Failures only warn.
- **Seed content is bundled:** `words.json`, `phrases.json`, `sentences.json` in
  `src/data/` ship inside the JS bundle — no server fetch needed for base content.

This means flashcard review, phrase/word browsing, bookmarks, and settings
already function without the server. The only missing piece for offline use is
caching the **app shell** so the app can boot with no network.

## Decisions

| Decision | Choice |
|---|---|
| Service worker | `vite-plugin-pwa` (Workbox `generateSW`) |
| Update strategy | `registerType: 'prompt'` — toast "New version — Reload" |
| Offline UX | Global offline banner + inline "needs connection" on online-only screens |
| Icons | Generated from the existing DEUTSCH brand mark (192/512/maskable + apple-touch) |

## Architecture

A PWA layer on top of the existing app. No backend changes; data ownership is
unchanged.

1. **Web App Manifest** — name, theme/background color, icons,
   `display: standalone`, start URL. Makes the app installable.
2. **Workbox service worker** — precaches the built app shell (JS/CSS/HTML/fonts)
   so the app boots offline. Generated and versioned per build; old caches are
   cleaned up automatically.
3. **Connectivity-aware UI** — a `useOnline` composable, a global offline banner,
   and inline degradation on the four online-only screens.

## Caching strategy

| Asset class | Strategy | Rationale |
|---|---|---|
| App shell (build JS/CSS/HTML) | Precache (`precacheAndRoute`) | Guarantees offline boot; versioned per build, old caches auto-cleaned |
| Navigation / `index.html` | NetworkFirst → cached `index.html` fallback | Fresh when online, SPA fallback offline |
| `/api/*` | NetworkOnly (not cached) | Server is a non-authoritative mirror; caching risks stale/conflicting data |
| Voice/transcribe POSTs | Bypassed | Non-cacheable, online-only |

Bundled seed data (`words.json` etc.) is part of the JS bundle, so it is covered
by the app-shell precache with no separate handling.

## Offline behavior per feature

**Works offline (already client-side):** Flashcard review / frenzy / speak,
Phrases browse + bookmark, word/vocab viewing, Settings, Home/stats, Results.
Mutations write to `localStorage`; the fire-and-forget `apiPersist` calls fail
silently (existing behavior) and re-sync naturally on the next online action.

> No write-replay queue is in scope (YAGNI): the server is non-authoritative, so
> there is nothing to reconcile beyond what `localStorage` already holds.

**Online-only (Chat, Exercise generation, Import/extract, Speaking
transcribe/pronounce):** when `!navigator.onLine`, render an inline
"This needs an internet connection" panel instead of firing the request.
Navigation still allows opening these screens.

## Components & files

**New:**
- `vite-plugin-pwa` config in `vite.config.ts` (manifest + Workbox `generateSW`,
  `registerType: 'prompt'`)
- `src/composables/useOnline.ts` — reactive `navigator.onLine` + `online`/`offline`
  event listeners
- `src/components/OfflineBanner.vue` — global indicator, mounted in `App.vue`
- `src/components/NeedsConnection.vue` — reusable inline panel for online-only views
- `src/components/PwaUpdatePrompt.vue` — "New version — Reload" toast wired to
  `registerSW({ onNeedRefresh })`
- `public/` icons: `pwa-192.png`, `pwa-512.png`, `pwa-maskable-512.png`,
  `apple-touch-icon.png` (generated from the brand mark)

**Modified:**
- `index.html` — set `<title>` to "Deutsch B1" (currently "Vite App"), add
  `theme-color` meta and `apple-touch-icon` link
- `src/App.vue` — mount `OfflineBanner` + `PwaUpdatePrompt`
- `src/views/ChatView.vue`, `ExerciseView.vue`, `ImportView.vue`,
  `SpeakingView.vue` — guard online-only actions behind `useOnline`, render
  `NeedsConnection` when offline

## Update flow

`registerType: 'prompt'`: on deploy the new service worker installs in the
background and fires `onNeedRefresh`. `PwaUpdatePrompt` shows a toast; clicking
Reload calls `updateSW()` to activate the new worker and reload. No mid-session
surprise reloads.

## Testing

- **Unit (vitest):**
  - `useOnline` toggles reactive state on `online`/`offline` events.
  - `NeedsConnection` renders when offline; online-only action is gated.
- **E2E (Playwright):**
  - Manifest is served and valid (name, icons, `display`, start URL).
  - App boots with the network blocked after first load (offline review path).
  - Offline banner appears when the browser context goes offline.
  - Update prompt appears on a service-worker update.

## Constraints & caveats

- **Secure context required.** Service workers need HTTPS (localhost is exempt).
  The dev server already supports HTTPS via `npm run dev:https`; plain `dev` works
  for local testing on localhost.
- **SW runs against the production build only.** `vite-plugin-pwa`'s worker is
  active under `vite build` + `vite preview`, not plain `vite dev`. SW
  verification (manual and E2E) runs against the build. `devOptions.enabled` is
  left off to avoid dev cache headaches.

## Out of scope

- Write-replay / sync-queue for offline mutations (server is non-authoritative).
- Caching `/api/*` responses.
- Offline support for LLM/voice features.
- Push notifications, background sync.
