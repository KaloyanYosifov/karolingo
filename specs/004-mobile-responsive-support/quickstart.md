# Quickstart: Mobile Responsive Support

**Date**: 2026-05-16

## Prerequisites

- Bun installed globally (`npm i -g bun` or system package manager)
- Node.js 20.19+ or 22.12+
- Chrome DevTools or Safari Web Inspector for mobile viewport testing

## Setup

```bash
cd /home/node/workspace
npm install
```

## Development

```bash
npm run dev
```

Open Chrome DevTools → Toggle Device Toolbar → Select iPhone XS (375×812) or custom 375×812 viewport.

## Verification Checklist

Test each page at 375×812pt viewport:

1. **Home** (`/`) — stats grid collapses to single column, no horizontal overflow
2. **Exercises** (`/exercises`) — exercise cards fit viewport, word tiles wrap
3. **Results** (`/exercises/results`) — feedback and scores readable, no overflow
4. **Chat** (`/chat`) — messages wrap, input stays above virtual keyboard area
5. **Chat with agent** (`/chat/:agentId`) — same as above with agent header
6. **Flashcards** (`/flashcards`) — deck list fits viewport
7. **Flashcard Review** (`/flashcards/:deckId`) — card content fits, flip works
8. **Phrases** (`/phrases`) — phrase cards stack vertically, no overflow
9. **Import** (`/import`) — form controls full-width, upload area touch-friendly
10. **Settings** (`/settings`) — all controls accessible and touch-sized
11. **About** — content fits viewport

## Key Things to Check

- No horizontal scrollbar on any page
- Bottom navigation visible and tappable
- Text readable without pinch-zoom
- Input fields don't zoom the page on focus
- Chat input accessible when keyboard would be open
- Long German words wrap or hyphenate (don't overflow)

## Tests

```bash
npm run test:unit
npm run test:e2e
```
