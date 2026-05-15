# Research: Mobile Responsive Support

**Date**: 2026-05-16 | **Branch**: `004-mobile-responsive-support`

## R1: iPhone XS Viewport & Safe Area Handling

**Decision**: Target 375×812pt viewport (iPhone XS logical resolution). Use CSS `env(safe-area-inset-*)` for notch and home indicator insets.

**Rationale**: iPhone XS uses a 375pt-wide viewport at 3x pixel density. The notch and home indicator create unsafe areas that clip content. CSS `env()` is the standard cross-browser approach supported since iOS 11.

**Implementation**:
- Add `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` to `index.html`
- Use `padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)` on the bottom nav and main content
- Bottom nav padding-bottom should include `env(safe-area-inset-bottom)` for the home indicator

**Alternatives considered**:
- Fixed pixel padding for notch: rejected — doesn't adapt to different devices or rotation
- JavaScript-based safe area detection: rejected — CSS `env()` is sufficient and performant

## R2: iOS Safari Virtual Keyboard Handling

**Decision**: Use `visualViewport` API to detect keyboard presence and adjust layout. Rely on CSS `dvh` units for viewport height.

**Rationale**: iOS Safari resizes the visual viewport when the keyboard appears but doesn't resize the layout viewport. The `visualViewport` API provides accurate dimensions. CSS `dvh` (dynamic viewport height) adapts to the browser chrome and keyboard state.

**Implementation**:
- Chat input anchoring: use `position: fixed; bottom: 0` with a `visualViewport` resize listener to offset by keyboard height
- Exercise input fields: ensure containers use `overflow-y: auto` so native scroll-into-view works when inputs are focused
- Use `height: 100dvh` instead of `100vh` where full-viewport height is needed

**Alternatives considered**:
- `window.innerHeight` polling: rejected — unreliable on iOS Safari, doesn't account for browser chrome
- `position: sticky` for chat input: rejected — interacts badly with iOS Safari scroll bounce

## R3: Responsive Typography & Font Scaling

**Decision**: Keep 16px base font size. Use `clamp()` for headings and large text. No changes to body text size.

**Rationale**: 16px is the minimum to prevent iOS Safari auto-zoom on input focus. The current 15px in `base.css` should be bumped to 16px. Headings that are 1.6-2rem can overflow at 375px, so `clamp()` provides fluid scaling.

**Implementation**:
- Update `base.css` font-size from 15px to 16px
- Headings: `font-size: clamp(1.2rem, 4vw, 2rem)` for h1, scaled down for h2-h3
- Long German compound words: add `overflow-wrap: break-word; hyphens: auto; lang="de"` to text containers

**Alternatives considered**:
- Viewport-width-only font sizing (`font-size: 4vw`): rejected — becomes unreadable on very small or very large screens
- rem-only sizing with no fluid range: rejected — doesn't adapt well at 375px

## R4: Component-Specific Mobile Patterns

### Chat View
- Message bubbles: change `max-width: 75%` to a responsive value that works at 375px (85-90% on mobile)
- Input bar: must stay above keyboard using `visualViewport` approach from R2
- Message area: use `flex: 1; overflow-y: auto` to fill available space

### Exercise Views (SentenceBuilder, WordMatcher, FillBlank)
- Word tiles in SentenceBuilder: currently use fixed sizing. Need `flex-wrap: wrap` with smaller padding/margins at 375px
- Exercise containers: reduce horizontal padding from 1.5rem to 1rem below 480px
- Buttons: already have 44px minimum via `pointer: coarse` media query

### Flashcards
- Card container: already uses `max-width: 600px` which fits 375px width
- Ensure card flip animation performs well on mobile (use `transform` and `will-change`)

### Home Dashboard
- Already has a 600px breakpoint for grid collapse — just needs fine-tuning for 375px
- Stats cards: ensure they don't overflow at narrow widths

### Settings & Import
- Form controls: ensure full-width inputs on mobile
- File upload area: ensure touch-friendly drop zone

## R5: CSS Architecture Decision

**Decision**: Add mobile-specific styles inline in each component's `<style scoped>` block using consistent breakpoints. Add shared responsive variables to `base.css`.

**Rationale**: The project uses scoped styles throughout — introducing a CSS utility framework or external stylesheet would be a significant architecture change beyond scope. Adding breakpoints within existing scoped blocks keeps changes localized and reviewable per-component.

**Breakpoints standardized**:
- `max-width: 480px` — small phones (iPhone XS in portrait at 375px)
- `max-width: 768px` — mobile/tablet threshold (existing)
- `min-width: 768px` — desktop (existing)

**Alternatives considered**:
- Tailwind CSS adoption: rejected — too large a change for this feature, conflicts with existing scoped styles
- Shared CSS utility file: rejected — minimal benefit over scoped breakpoints, adds an import to manage

## R6: Performance on Mobile

**Decision**: No new dependencies. CSS-only responsive changes. Leverage existing Vite code-splitting.

**Rationale**: The app already uses lazy-loaded routes via Vite. CSS changes have zero JavaScript overhead. The only JS addition is a small `visualViewport` listener for chat keyboard handling.

**Performance considerations**:
- Avoid JS-driven layout recalculations — use CSS media queries exclusively
- Use `transform` for animations (GPU-accelerated) instead of `top/left/width/height`
- Touch scroll: ensure `-webkit-overflow-scrolling: touch` on scrollable containers (legacy iOS support)
