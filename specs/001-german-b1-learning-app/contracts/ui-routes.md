# Contract: UI Routes

Vue Router SPA routes. All routes are client-side, served from a single `index.html`.

---

## Routes

| Path | View | Description |
|------|------|-------------|
| `/` | HomeView | Dashboard — session start, progress summary, due flashcards count |
| `/exercises` | ExerciseView | Active exercise session (sentence-build, match, fill-blank) |
| `/exercises/results` | ResultsView | Session summary — score, mistakes, review items |
| `/chat` | ChatView | AI conversation teacher — agent selector, chat interface |
| `/chat/:agentId` | ChatView | Conversation with a specific agent |
| `/flashcards` | FlashcardsView | Flashcard deck browser and review interface |
| `/flashcards/:deckId` | FlashcardReviewView | Review session for a specific deck |
| `/phrases` | PhrasesView | Colloquial phrases library browser |
| `/import` | ImportView | Content extraction page — paste text or URL |
| `/settings` | SettingsView | App settings — session size, categories, agent management |

---

## Navigation

Primary navigation is a persistent sidebar or bottom nav with:
- Home (dashboard)
- Practice (exercises)
- Chat (AI teacher)
- Flashcards
- Phrases
- Import

Settings is accessible from a gear icon in the top bar.

---

## Route Guards

No authentication guards needed (single-user, local app). The only guard:

- `/exercises/results` — redirects to `/exercises` if no completed session data exists
- `/flashcards/:deckId` — redirects to `/flashcards` if deck ID not found
- `/chat/:agentId` — redirects to `/chat` if agent ID not found
