# Implementation Plan: Mobile Responsive Support

**Branch**: `004-mobile-responsive-support` | **Date**: 2026-05-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-mobile-responsive-support/spec.md`

**User notes**: Use the frontend-design plugin (Claude) for UI updates. Install bun globally if needed to run the server.

## Summary

Make all 11 pages of the German B1 learning app fully usable on mobile phones, with iPhone XS (375×812pt) as the baseline viewport. The app already has a sidebar/bottom-nav toggle at 768px and 44px touch targets. This plan addresses the remaining gaps: viewport meta configuration, iOS safe area insets, responsive typography, per-component layout adjustments for narrow screens, and iOS Safari keyboard handling in the chat view. All changes are CSS-only except a small `visualViewport` listener for the chat input.

## Technical Context

**Language/Version**: TypeScript 6.0.0, Vue 3.5.32, Vite 8.0.8

**Primary Dependencies**: Vue Router 5.0.4, Pinia 3.0.4 (no CSS framework — custom scoped styles)

**Storage**: localStorage via pinia-plugin-persistedstate (no changes needed)

**Testing**: Vitest 4.1.4 (unit), Playwright 1.60.0 (E2E)

**Target Platform**: Mobile Safari and Chrome on iOS (iPhone XS baseline, 375×812pt at 3x). Desktop browsers unchanged.

**Project Type**: Single-page web application (Vue 3 SPA with Bun backend proxy)

**Performance Goals**: Zero JavaScript overhead for responsive layout. CSS-only media queries. One small `visualViewport` listener for chat keyboard handling.

**Constraints**: No new dependencies. No CSS framework migration. Scoped styles architecture preserved. No breaking changes to existing desktop layout.

**Scale/Scope**: 11 routes, 10 view files, ~30 component files. ~63 source files total. Changes concentrated in views and App.vue.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Security-First | PASS | No user input handling changes. CSS-only. No new attack surface. |
| II. Performance | PASS | CSS media queries have zero runtime cost. No new JS bundles. `visualViewport` listener is lightweight. GPU-accelerated transforms for animations. |
| III. Dependency Safety | PASS | No new dependencies introduced. |
| IV. Test-First | PASS | Visual regression testing via Playwright viewport configuration. Unit tests for visualViewport composable if created. |
| V. Specification Compliance | PASS | Each FR and SC maps to testable viewport checks. |

**Quality Gates**:
1. Specification Gate: PASS — spec reviewed, acceptance scenarios defined
2. Test Gate: Write viewport-specific Playwright tests before implementation
3. Implementation Gate: All tests pass, lint clean
4. Security Gate: N/A — no security-sensitive changes
5. Performance Gate: No new JS bundle size, no layout thrashing
6. Compliance Gate: FR/SC compliance matrix after implementation

## Project Structure

### Documentation (this feature)

```text
specs/004-mobile-responsive-support/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Phase 0 research findings
├── data-model.md        # Phase 1 data model (no changes needed)
├── quickstart.md        # Phase 1 verification guide
├── contracts/
│   └── ui-breakpoints.md  # Responsive breakpoint contract
├── checklists/
│   └── requirements.md    # Spec quality checklist
└── tasks.md             # Phase 2 output (created by /speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── App.vue                          # Layout: sidebar, bottom-nav, safe areas
├── assets/
│   ├── base.css                     # CSS variables, font-size fix (15→16px)
│   └── main.css                     # Touch targets, responsive utilities
├── views/
│   ├── HomeView.vue                 # Dashboard grid responsive refinement
│   ├── ChatView.vue                 # Chat layout, keyboard handling
│   ├── ExerciseView.vue             # Exercise container responsive padding
│   ├── ResultsView.vue              # Results layout mobile adaptation
│   ├── FlashcardsView.vue           # Deck list mobile layout
│   ├── FlashcardReviewView.vue      # Card display mobile sizing
│   ├── PhrasesView.vue              # Phrase cards mobile stacking
│   ├── ImportView.vue               # Import form mobile layout
│   ├── SettingsView.vue             # Settings form mobile layout
│   └── AboutView.vue                # Minimal — viewport fit only
├── components/
│   ├── chat/
│   │   ├── ChatInput.vue            # Input bar keyboard offset
│   │   ├── ChatMessage.vue          # Message bubble width scaling
│   │   ├── AgentSelector.vue        # Agent grid mobile layout
│   │   ├── AgentCard.vue            # Card sizing for mobile
│   │   └── AgentEditor.vue          # Editor form mobile layout
│   ├── exercises/
│   │   ├── SentenceBuilder.vue      # Word tile wrapping for narrow screens
│   │   ├── WordMatcher.vue          # Match layout mobile adaptation
│   │   └── FillBlank.vue            # Input sizing for mobile
│   ├── flashcards/
│   │   ├── FlashcardView.vue        # Card content mobile fit
│   │   ├── DeckList.vue             # Deck items mobile sizing
│   │   └── DeckEditor.vue           # Editor form mobile layout
│   ├── corrections/
│   │   ├── ExerciseChatPanel.vue    # Panel height for mobile
│   │   ├── CorrectionSummary.vue    # Summary layout mobile
│   │   ├── ErrorHighlight.vue       # Highlight sizing
│   │   └── CorrectionTooltip.vue    # Tooltip positioning mobile
│   ├── phrases/
│   │   ├── PhraseCard.vue           # Card width for mobile
│   │   └── CategoryList.vue         # Category nav mobile
│   └── common/
│       ├── WordTile.vue             # Tile sizing responsive
│       └── FeedbackBanner.vue       # Banner width for mobile
├── composables/
│   └── useVisualViewport.ts         # NEW: keyboard height detection (chat only)
└── index.html                       # viewport-fit=cover meta tag

tests/
├── e2e/
│   └── mobile-viewport.spec.ts      # NEW: Playwright mobile viewport tests
└── unit/
    └── composables/
        └── useVisualViewport.spec.ts # NEW: unit test for viewport composable
```

**Structure Decision**: Single SPA project. No new directories beyond one composable file and test files. All responsive changes are within existing component `<style scoped>` blocks.

## Implementation Strategy

### Phase 1: Foundation (Global CSS & Viewport)

**Files changed**: `index.html`, `src/assets/base.css`, `src/assets/main.css`

1. Update `index.html` viewport meta tag to include `viewport-fit=cover` for safe area support
2. Fix `base.css` font-size from `15px` to `16px` (prevents iOS Safari auto-zoom on input focus)
3. Add global responsive utilities to `main.css`:
   - `overflow-wrap: break-word` and `hyphens: auto` for German compound words
   - Standardized mobile padding reduction at `max-width: 480px`
4. Add CSS custom properties for responsive spacing to `base.css`

### Phase 2: App Shell (Layout & Navigation)

**Files changed**: `src/App.vue`

1. Add `env(safe-area-inset-bottom)` padding to bottom navigation
2. Add `env(safe-area-inset-top)` padding to main content area
3. Ensure `.main-content` padding-bottom accounts for safe area + bottom nav height
4. Verify bottom nav items remain touch-accessible at 375px width (7 items in ~375px)

### Phase 3: View-by-View Mobile Adaptation (P1 Priority)

**ChatView + Chat Components** (P1):
- `src/views/ChatView.vue`: adjust container, message area flex layout for mobile
- `src/components/chat/ChatMessage.vue`: increase message bubble max-width to 85-90% on mobile
- `src/components/chat/ChatInput.vue`: add `visualViewport` listener for keyboard offset
- `src/composables/useVisualViewport.ts`: new composable for keyboard height detection
- `src/components/chat/AgentSelector.vue`: mobile grid layout for agent cards
- `src/components/chat/AgentCard.vue`: card sizing for mobile
- `src/components/chat/AgentEditor.vue`: form layout for mobile

**ExerciseView + Exercise Components** (P1):
- `src/views/ExerciseView.vue`: reduce padding, adjust button layout for mobile
- `src/components/exercises/SentenceBuilder.vue`: word tile wrapping, smaller tile padding
- `src/components/exercises/WordMatcher.vue`: match pair layout stacking for mobile
- `src/components/exercises/FillBlank.vue`: full-width input on mobile
- `src/components/corrections/ExerciseChatPanel.vue`: panel height adjustment
- `src/components/corrections/CorrectionSummary.vue`: summary layout
- `src/components/corrections/CorrectionTooltip.vue`: tooltip positioning

**ResultsView** (P1):
- `src/views/ResultsView.vue`: ensure results cards and feedback stack correctly at 375px

### Phase 4: View-by-View Mobile Adaptation (P2-P3 Priority)

**FlashcardsView + Flashcard Components** (P2):
- `src/views/FlashcardsView.vue`: deck list layout for mobile
- `src/views/FlashcardReviewView.vue`: card display sizing
- `src/components/flashcards/FlashcardView.vue`: card content fit
- `src/components/flashcards/DeckList.vue`: list item sizing
- `src/components/flashcards/DeckEditor.vue`: editor form mobile

**PhrasesView** (P2):
- `src/views/PhrasesView.vue`: phrase cards stacking
- `src/components/phrases/PhraseCard.vue`: card width for mobile
- `src/components/phrases/CategoryList.vue`: category nav mobile

**HomeView** (P2):
- `src/views/HomeView.vue`: refine existing 600px breakpoint, test at 375px

**SettingsView & ImportView** (P3):
- `src/views/SettingsView.vue`: form controls full-width, touch-sized
- `src/views/ImportView.vue`: upload area and form mobile layout

**AboutView** (P3):
- `src/views/AboutView.vue`: minimal — ensure viewport fit

### Phase 5: Testing & Verification

1. Write Playwright tests with iPhone XS viewport (375×812)
2. Write unit test for `useVisualViewport` composable
3. Visual verification of all 11 pages at 375×812 viewport
4. Run existing test suite to verify no regressions
5. Compliance matrix: map each FR and SC to verification evidence

## Key Technical Decisions

| Decision | Rationale |
|----------|-----------|
| CSS-only responsive (no JS layout) | Zero runtime cost, leverages existing scoped styles |
| `env(safe-area-inset-*)` for notch/home indicator | Standard CSS approach, supported since iOS 11 |
| `visualViewport` API for chat keyboard | Only reliable way to detect iOS keyboard height |
| `clamp()` for heading typography | Fluid scaling between mobile and desktop without breakpoints |
| No new CSS framework | Preserves existing architecture, avoids scope creep |
| `overflow-wrap: break-word` + `hyphens: auto` | Handles long German compound words without layout breaks |
| `16px` minimum input font-size | Prevents iOS Safari auto-zoom on input focus |
| `100dvh` instead of `100vh` | Accounts for iOS Safari browser chrome changes |

## Complexity Tracking

No constitution violations. No complexity justifications needed.

## Dev Environment

```bash
# Install bun globally if not present
npm i -g bun

# Install dependencies
npm install

# Run dev server
npm run dev

# Run tests
npm run test:unit
npm run test:e2e

# Type check
npm run type-check

# Lint
npm run lint
```

Use Chrome DevTools device toolbar with iPhone XS (375×812) for development testing. Use the frontend-design plugin (`/frontend-design`) for UI consultation during implementation.
