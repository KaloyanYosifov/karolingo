# UI Contract: Responsive Breakpoints

**Date**: 2026-05-16

## Breakpoint System

| Token | Value | Usage |
|-------|-------|-------|
| `--bp-mobile` | `480px` | Small phones (iPhone XS portrait at 375px) |
| `--bp-tablet` | `768px` | Mobile/tablet threshold (existing) |
| `--bp-desktop` | `1024px` | Large desktop (minimal use) |

## Spacing Contract

| Context | Desktop (≥768px) | Mobile (<480px) |
|---------|-----------------|-----------------|
| Page padding | `1.5rem` | `1rem` |
| Card padding | `1.5rem` | `1rem` |
| Grid gap | `1rem` | `0.75rem` |
| Bottom nav clearance | `0` | `5rem + env(safe-area-inset-bottom)` |

## Typography Contract

| Element | Desktop | Mobile (375px) |
|---------|---------|---------------|
| Body | `16px` | `16px` (no change) |
| H1 | `2rem` | `clamp(1.2rem, 5vw, 2rem)` |
| H2 | `1.5rem` | `clamp(1.1rem, 4vw, 1.5rem)` |
| Input text | `16px` | `16px` (prevents iOS zoom) |

## Touch Target Contract

All interactive elements must meet:
- Minimum size: `44px × 44px`
- Enforced via `@media (pointer: coarse)` in `main.css`

## Safe Area Contract

The app must respect iOS safe areas:
- Top: `env(safe-area-inset-top)` — for status bar / notch
- Bottom: `env(safe-area-inset-bottom)` — for home indicator
- Applied to: bottom navigation bar, main content area, chat input bar
