# Data Model: Mobile Responsive Support

**Date**: 2026-05-16 | **Branch**: `004-mobile-responsive-support`

## Overview

This feature is CSS/layout-only. No data model changes are required. No new entities, database tables, API endpoints, or data structures are introduced.

## Existing Entities (Unchanged)

The following entities exist in the app and are relevant only because their display must adapt to mobile viewports:

- **Word** (vocabulary items) — displayed in exercise tiles, flashcards, phrases
- **Sentence** — displayed in exercise prompts and results
- **Agent** (chat personas) — displayed in agent selector and chat headers
- **Flashcard / FlashcardDeck** — displayed in card review UI
- **ChatMessage** — displayed in chat message bubbles

No schema, validation, or relationship changes are needed for any of these entities.

## State Changes

No Pinia store changes are required. The existing `persistedState` configuration remains unchanged.

One new piece of transient UI state may be tracked via Vue `ref()`:
- **visualViewportHeight** — used in ChatView to offset the input bar above the iOS keyboard. This is ephemeral (not persisted) and component-local.
