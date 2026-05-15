# Feature Specification: Mobile Responsive Support

**Feature Branch**: `004-mobile-responsive-support`

**Created**: 2026-05-16

**Status**: Draft

**Input**: User description: "I want to support mobile. I would like to make every page usable by a mobile phone. IPHONE XS is the baseline"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse and Navigate on Mobile (Priority: P1)

A learner opens the app on their iPhone XS while commuting. They tap the bottom navigation to switch between Home, Chat, Exercises, Flashcards, and Phrases. Every page loads within the viewport without horizontal scrolling. Text is readable without zooming, buttons and links are easy to tap, and the navigation feels natural on a small screen.

**Why this priority**: Navigation is the foundation of the mobile experience. If users can't move between pages comfortably, nothing else matters.

**Independent Test**: Open every page on an iPhone XS (375×812pt viewport). Confirm no horizontal overflow, all nav items are reachable, and all text is legible at default zoom.

**Acceptance Scenarios**:

1. **Given** a user on an iPhone XS, **When** they open any page in the app, **Then** the content fits within the 375pt-wide viewport with no horizontal scrollbar
2. **Given** a user on mobile, **When** they tap a bottom navigation item, **Then** the corresponding page loads and no content is hidden behind the navigation bar
3. **Given** a user on mobile, **When** they view any page, **Then** all body text is at least 16px and readable without zooming

---

### User Story 2 - Complete an Exercise Session on Mobile (Priority: P1)

A learner starts a grammar or vocabulary exercise on their phone. They can read the prompts, type answers using the on-screen keyboard, select options, and view results — all without the keyboard covering input fields or content being cut off.

**Why this priority**: Exercises are the core learning activity. If the exercise flow breaks on mobile, the app fails its primary purpose.

**Independent Test**: Complete a full exercise flow (start → answer questions → view results) on an iPhone XS. Verify that input fields scroll into view when the keyboard appears and that the results page displays correctly.

**Acceptance Scenarios**:

1. **Given** a user doing an exercise on mobile, **When** the on-screen keyboard appears, **Then** the active input field scrolls into view and remains visible above the keyboard
2. **Given** a user on the results page, **When** they view their exercise results, **Then** all scores, corrections, and feedback are fully visible without horizontal scrolling
3. **Given** a user in an exercise, **When** they interact with any button or input, **Then** the tap target is at least 44×44pt

---

### User Story 3 - Chat with an AI Agent on Mobile (Priority: P1)

A learner opens the Chat page on their phone to practice German conversation. They can read the message history, type messages, send them, and read AI responses. The chat interface scrolls naturally, the input stays anchored at the bottom, and long messages wrap properly.

**Why this priority**: Conversational practice is a primary feature. Chat interfaces have specific mobile challenges (keyboard interaction, message scrolling, input anchoring) that must work flawlessly.

**Independent Test**: Open a chat with an AI agent on iPhone XS. Send several messages and verify the conversation scrolls, the input bar stays accessible, and messages wrap within the screen width.

**Acceptance Scenarios**:

1. **Given** a user in the chat view on mobile, **When** they type a message, **Then** the message input stays visible above the keyboard and does not get covered
2. **Given** a user reading chat messages, **When** a new AI response arrives, **Then** the chat automatically scrolls to show the newest message
3. **Given** a long message from the AI, **When** displayed on mobile, **Then** the text wraps within the viewport and any code or formatted content scrolls horizontally within its container only

---

### User Story 4 - Review Flashcards on Mobile (Priority: P2)

A learner reviews a flashcard deck on their phone. They can see the card content clearly, flip cards with a tap, and navigate between cards with swipe gestures or buttons. The card layout adapts to the smaller screen without truncating content.

**Why this priority**: Flashcards are a high-frequency mobile use case — learners often review during short breaks. The interaction model (flip, swipe) maps well to touch.

**Independent Test**: Open a flashcard deck on iPhone XS and review at least 5 cards. Verify card content is fully visible, flip interaction works with a tap, and navigation between cards is smooth.

**Acceptance Scenarios**:

1. **Given** a user reviewing flashcards on mobile, **When** they view a card, **Then** the card content fits within the screen without truncation or overflow
2. **Given** a user on the flashcard review screen, **When** they tap a card, **Then** it flips to reveal the answer smoothly
3. **Given** a flashcard with long content, **When** displayed on mobile, **Then** the text size adjusts or the card becomes scrollable to show all content

---

### User Story 5 - Manage Settings and Import Content on Mobile (Priority: P3)

A learner accesses the Settings and Import pages on their phone. Form elements (dropdowns, text inputs, toggles) are touch-friendly and properly sized. File upload or content import works on mobile browsers.

**Why this priority**: These are less frequently used pages, but they must still be functional. A broken settings page erodes trust in the app's quality.

**Independent Test**: Open Settings and Import pages on iPhone XS. Verify all form controls are usable with touch and that any file import triggers the mobile file picker.

**Acceptance Scenarios**:

1. **Given** a user on the settings page on mobile, **When** they interact with any form control, **Then** the control is at least 44×44pt and responds to touch
2. **Given** a user on the import page on mobile, **When** they trigger a file import, **Then** the mobile file picker opens correctly

---

### Edge Cases

- What happens when the device orientation changes from portrait to landscape?
- How does the layout behave when the browser chrome (address bar) is visible vs. hidden on iOS Safari?
- What happens with very long German compound words that exceed the container width?
- How does the app handle the iPhone XS notch/safe area insets?
- What happens when the user has increased their system font size (Dynamic Type / accessibility settings)?
- How do pages behave during slow network conditions on mobile?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every page MUST render without horizontal scrolling on a 375pt-wide viewport (iPhone XS baseline)
- **FR-002**: All interactive elements (buttons, links, inputs, cards) MUST have a minimum tap target of 44×44pt
- **FR-003**: Body text MUST be at least 16px to prevent iOS Safari auto-zoom on input focus
- **FR-004**: The app MUST respect iOS safe area insets (notch and home indicator) so no content is hidden behind system UI
- **FR-005**: Input fields MUST scroll into view when the on-screen keyboard appears, keeping the active field visible
- **FR-006**: The chat input MUST remain anchored and accessible above the keyboard during conversation
- **FR-007**: All pages MUST have adequate spacing so that content does not overlap with the fixed bottom navigation bar
- **FR-008**: Tables, code blocks, and other wide content MUST either reflow for mobile or provide contained horizontal scrolling (within their own container, not the page)
- **FR-009**: The app MUST be usable in portrait orientation on iPhone XS at minimum; landscape orientation SHOULD be supported but is not required
- **FR-010**: Navigation (bottom bar) MUST be reachable with one-handed use on iPhone XS
- **FR-011**: Long German compound words MUST wrap or hyphenate rather than causing container overflow

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 11 pages pass visual inspection on a 375×812pt viewport with no horizontal overflow and no content hidden behind system UI
- **SC-002**: 100% of interactive elements meet the 44×44pt minimum tap target size
- **SC-003**: Users can complete a full exercise flow (start → answer → results) on iPhone XS without needing to zoom or scroll horizontally
- **SC-004**: Users can hold a multi-turn chat conversation on iPhone XS with the input always accessible and messages readable
- **SC-005**: Flashcard review is fully functional on iPhone XS — cards display, flip, and navigate without content truncation
- **SC-006**: No page has text smaller than 16px for body content
- **SC-007**: The app scores 90+ on Google Lighthouse mobile usability audit (or equivalent automated check)

## Assumptions

- The iPhone XS viewport (375×812pt at 3x) serves as the minimum supported screen size; larger phones will work by extension
- The existing bottom navigation bar and 768px breakpoint provide a starting foundation that will be extended, not replaced
- Portrait orientation is the primary mobile use case; landscape is a secondary concern
- The app runs in mobile Safari and Chrome on iOS; native app wrappers (PWA, Capacitor) are out of scope for this feature
- Users have a stable internet connection; offline support is not in scope
- The existing CSS custom properties and scoped styles approach will continue to be used (no CSS framework migration)
- Accessibility beyond tap targets and font sizes (e.g., screen reader support, VoiceOver) is out of scope for this feature but should not be regressed
