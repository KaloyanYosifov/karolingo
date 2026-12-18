<script setup lang="ts">
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useFrenzyStore } from '@/stores/frenzy'
import { useFlashcardStore } from '@/stores/flashcard'
import FrenzyCard from '@/components/flashcards/FrenzyCard.vue'
import FrenzyProgress from '@/components/flashcards/FrenzyProgress.vue'
import FrenzyResults from '@/components/flashcards/FrenzyResults.vue'

const router = useRouter()
const route = useRoute()
const frenzyStore = useFrenzyStore()
const flashcardStore = useFlashcardStore()

type ViewState = 'deck-select' | 'settings' | 'resume-prompt' | 'playing' | 'feedback' | 'results'

const viewState = ref<ViewState>('deck-select')
const selectedDeckIds = ref<string[]>([])
const feedbackResult = ref<{ isCorrect: boolean; correctAnswer: string } | null>(null)
const cardStartTime = ref(0)
const showSettings = ref(false)

const allDecks = computed(() => Array.from(flashcardStore.decks.values()))
const deckDueCounts = computed(() => flashcardStore.getDueCounts())
const totalSelectedDue = computed(() => {
  let count = 0
  for (const id of selectedDeckIds.value) {
    count += (deckDueCounts.value.get(id) ?? 0)
  }
  return count
})

onMounted(() => {
  const deckIdsParam = route.query.deckIds as string | undefined
  if (deckIdsParam) {
    const ids = deckIdsParam.split(',').filter((id) => flashcardStore.decks.has(id))
    if (ids.length > 0) {
      selectedDeckIds.value = ids
      const resumed = frenzyStore.resumeSession()
      if (resumed) {
        viewState.value = 'resume-prompt'
      } else {
        viewState.value = 'deck-select'
      }
      return
    }
  }

  const resumed = frenzyStore.resumeSession()
  if (resumed) {
    viewState.value = 'resume-prompt'
    return
  }

  selectedDeckIds.value = allDecks.value
    .filter((d) => (deckDueCounts.value.get(d.id) ?? 0) > 0)
    .map((d) => d.id)
  viewState.value = 'deck-select'
})

function toggleDeck(deckId: string) {
  const idx = selectedDeckIds.value.indexOf(deckId)
  if (idx >= 0) {
    selectedDeckIds.value.splice(idx, 1)
  } else {
    selectedDeckIds.value.push(deckId)
  }
}

function startFrenzy(deckIds?: string[]) {
  const ids = deckIds ?? selectedDeckIds.value
  frenzyStore.startSession(ids)
  cardStartTime.value = performance.now()
  viewState.value = 'playing'
}

function resumeSession() {
  cardStartTime.value = performance.now()
  viewState.value = 'playing'
}

function abandonAndRestart() {
  frenzyStore.endSession()
  startFrenzy()
}

function showFeedback(result: { isCorrect: boolean; correctAnswer: string }) {
  feedbackResult.value = {
    isCorrect: result.isCorrect,
    correctAnswer: result.correctAnswer,
  }
  viewState.value = 'feedback'

  setTimeout(() => {
    feedbackResult.value = null
    if (!frenzyStore.isSessionActive) {
      viewState.value = 'results'
    } else {
      cardStartTime.value = performance.now()
      viewState.value = 'playing'
    }
  }, 1200)
}

function onAnswer(userAnswer: string) {
  const card = frenzyStore.currentCard
  if (!card) return
  showFeedback(frenzyStore.answerCard(userAnswer))
}

function onTimeout() {
  showFeedback(frenzyStore.expireCard())
}

function endEarly() {
  frenzyStore.endSession()
  viewState.value = 'results'
}

function exitFrenzy() {
  router.push('/flashcards')
}
</script>

<template>
  <div class="frenzy-view">
    <!-- Empty state -->
    <div v-if="viewState === 'deck-select' && allDecks.length === 0" class="empty-state">
      <h1>Flashcard Frenzy</h1>
      <p>No flashcard decks found. Create some decks first!</p>
      <button class="btn-start" @click="exitFrenzy">Go to Flashcards</button>
    </div>

    <!-- Deck Selector -->
    <div v-else-if="viewState === 'deck-select'" class="deck-select">
      <header class="frenzy-header">
        <button class="btn-back" @click="exitFrenzy">← Back</button>
        <h1>Flashcard Frenzy</h1>
        <button
          class="btn-settings"
          @click="showSettings = !showSettings"
          aria-label="Settings"
        >&#9881;</button>
      </header>

      <div v-if="showSettings" class="settings-panel">
        <div class="setting-row">
          <label>Timer (seconds)</label>
          <input
            type="range"
            :min="3"
            :max="30"
            :value="frenzyStore.settings.timerDuration"
            @input="frenzyStore.updateSettings({ timerDuration: Number(($event.target as HTMLInputElement).value) })"
          />
          <span class="setting-value">{{ frenzyStore.settings.timerDuration }}s</span>
        </div>
        <div class="setting-row">
          <label>Answer Mode</label>
          <select
            :value="frenzyStore.settings.answerMode"
            @change="frenzyStore.updateSettings({ answerMode: ($event.target as HTMLSelectElement).value as 'auto' | 'recognition' | 'recall' })"
          >
            <option value="auto">Auto</option>
            <option value="recognition">Multiple Choice</option>
            <option value="recall">Typed</option>
          </select>
        </div>
        <div class="setting-row">
          <label>Direction</label>
          <select
            :value="frenzyStore.settings.direction"
            @change="frenzyStore.updateSettings({ direction: ($event.target as HTMLSelectElement).value as 'front-to-back' | 'back-to-front' })"
          >
            <option value="front-to-back">DE → EN</option>
            <option value="back-to-front">EN → DE</option>
          </select>
        </div>
        <div class="setting-row">
          <label>Cards per session</label>
          <input
            type="number"
            :min="1"
            :max="50"
            :value="frenzyStore.settings.sessionSize"
            @input="frenzyStore.updateSettings({ sessionSize: Number(($event.target as HTMLInputElement).value) })"
          />
        </div>
      </div>

      <div class="deck-checklist">
        <p class="select-label">Select decks to include:</p>
        <div
          v-for="deck in allDecks"
          :key="deck.id"
          class="deck-check-item"
          @click="toggleDeck(deck.id)"
        >
          <input
            type="checkbox"
            :checked="selectedDeckIds.includes(deck.id)"
            @click.stop
            @change="toggleDeck(deck.id)"
          />
          <span class="deck-check-name">{{ deck.name }}</span>
          <span v-if="(deckDueCounts.get(deck.id) ?? 0) > 0" class="due-badge">
            {{ deckDueCounts.get(deck.id) }} due
          </span>
        </div>
      </div>

      <div class="direction-toggle">
        <button
          class="dir-btn"
          :class="{ active: frenzyStore.settings.direction === 'front-to-back' }"
          @click="frenzyStore.updateSettings({ direction: 'front-to-back' })"
        >
          🇩🇪 → 🇬🇧
        </button>
        <button
          class="dir-btn"
          :class="{ active: frenzyStore.settings.direction === 'back-to-front' }"
          @click="frenzyStore.updateSettings({ direction: 'back-to-front' })"
        >
          🇬🇧 → 🇩🇪
        </button>
      </div>

      <div class="start-actions">
        <button
          class="btn-start"
          :disabled="totalSelectedDue === 0"
          @click="startFrenzy()"
        >
          Start Frenzy ({{ totalSelectedDue }} cards)
        </button>
      </div>
    </div>

    <!-- Resume Prompt -->
    <div v-else-if="viewState === 'resume-prompt'" class="resume-prompt">
      <h2>Session in Progress</h2>
      <p v-if="frenzyStore.activeSession">
        {{ frenzyStore.activeSession.currentIndex }} of {{ frenzyStore.activeSession.cardOrder.length }} cards completed
      </p>
      <div class="resume-actions">
        <button class="btn-start" @click="resumeSession">Resume</button>
        <button class="btn-secondary" @click="abandonAndRestart">Start New</button>
      </div>
    </div>

    <!-- Playing -->
    <template v-else-if="viewState === 'playing' || viewState === 'feedback'">
      <FrenzyProgress
        v-if="frenzyStore.activeSession"
        :current-index="frenzyStore.activeSession.currentIndex"
        :total="frenzyStore.activeSession.cardOrder.length"
        :score="frenzyStore.activeSession.score"
        :streak="frenzyStore.activeSession.streak"
        :combo-multiplier="frenzyStore.activeSession.comboMultiplier"
      />

      <div v-if="viewState === 'feedback' && feedbackResult" class="feedback-overlay" :class="feedbackResult.isCorrect ? 'correct' : 'incorrect'">
        <div class="feedback-text">
          {{ feedbackResult.isCorrect ? 'Correct!' : 'Incorrect' }}
        </div>
        <div v-if="!feedbackResult.isCorrect" class="feedback-answer">
          {{ feedbackResult.correctAnswer }}
        </div>
      </div>

      <FrenzyCard
        v-else-if="frenzyStore.currentCard"
        :key="frenzyStore.currentCard.id"
        :card="frenzyStore.currentCard"
        :timer-duration="frenzyStore.activeSession?.settings.timerDuration ?? 10"
        :answer-mode="frenzyStore.activeSession?.settings.answerMode ?? 'auto'"
        :prompt-field="frenzyStore.promptField"
        :answer-field="frenzyStore.answerField"
        :card-pool="Array.from(flashcardStore.cards.values())"
        @answer="onAnswer"
        @timeout="onTimeout"
      />

      <button class="btn-end" @click="endEarly">End Session</button>
    </template>

    <!-- Results -->
    <FrenzyResults
      v-else-if="viewState === 'results'"
      :session="frenzyStore.activeSession ?? frenzyStore.sessionHistory[frenzyStore.sessionHistory.length - 1] ?? null"
      :incorrect-cards="frenzyStore.incorrectCards"
      @done="exitFrenzy"
    />

  </div>
</template>

<style scoped>
.frenzy-view {
  max-width: 600px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
  position: relative;
}

.frenzy-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.frenzy-header h1 {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--color-ink);
  margin: 0;
  flex: 1;
  text-align: center;
}

.btn-back {
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--color-text-muted);
  font-family: inherit;
}

.btn-settings {
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.4rem 0.6rem;
  font-size: 1.1rem;
  cursor: pointer;
  color: var(--color-text-muted);
}

.settings-panel {
  background: #f9f9fb;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.setting-row label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-muted);
  min-width: 120px;
}

.setting-row input[type="range"] {
  flex: 1;
}

.setting-row input[type="number"] {
  width: 60px;
  padding: 0.3rem;
  border: 1px solid #ddd;
  border-radius: 0;
  font-size: 0.9rem;
  font-family: inherit;
}

.setting-row select {
  padding: 0.3rem 0.5rem;
  border: 1px solid #ddd;
  border-radius: 0;
  font-size: 0.9rem;
  font-family: inherit;
}

.setting-value {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-primary);
  min-width: 30px;
}

.select-label {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin: 0.5rem 0;
}

.deck-checklist {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.deck-check-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.75rem 1rem;
  cursor: pointer;
  transition: border-color 0.15s;
}

.deck-check-item:hover {
  border-color: var(--color-primary);
}

.deck-check-name {
  flex: 1;
  font-weight: 600;
  color: var(--color-ink);
}

.due-badge {
  background: var(--color-action);
  color: #fff;
  border-radius: 0;
  padding: 0.15rem 0.5rem;
  font-size: 0.7rem;
  font-weight: 600;
}

.direction-toggle {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.dir-btn {
  flex: 1;
  padding: 0.75rem;
  border: 2px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 1.1rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  font-family: inherit;
}

.dir-btn.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.start-actions {
  margin-top: 1rem;
}

.btn-start {
  width: 100%;
  padding: 0.85rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  transition: opacity 0.15s;
}

.btn-start:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-secondary {
  width: 100%;
  padding: 0.85rem;
  background: var(--color-surface);
  color: var(--color-primary);
  border: 2px solid var(--color-primary);
  border-radius: 0;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.btn-end {
  align-self: center;
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.4rem 1rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--ink-faint);
  font-family: inherit;
  margin-top: 0.5rem;
}

.resume-prompt {
  text-align: center;
  padding: 3rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.resume-prompt h2 {
  font-size: 1.4rem;
  font-weight: 700;
  margin: 0;
}

.resume-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 300px;
}

.feedback-overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 2rem;
  border-radius: 0;
  animation: feedbackPop 0.3s ease-out;
}

.feedback-overlay.correct {
  background: #f0fdf4;
  border: 2px solid #22c55e;
}

.feedback-overlay.incorrect {
  background: #fef2f2;
  border: 2px solid #ef4444;
}

.feedback-text {
  font-size: 1.5rem;
  font-weight: 700;
}

.correct .feedback-text {
  color: #22c55e;
}

.incorrect .feedback-text {
  color: #ef4444;
}

.feedback-answer {
  margin-top: 0.5rem;
  font-size: 1.1rem;
  color: var(--color-ink);
  font-weight: 600;
}

.empty-state {
  text-align: center;
  padding: 3rem 2rem;
  color: var(--ink-faint);
}

@keyframes feedbackPop {
  0% { transform: scale(0.8); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

@media (max-width: 480px) {
  .frenzy-view {
    gap: 0.75rem;
  }

  .frenzy-header h1 {
    font-size: 1.2rem;
  }

  .setting-row {
    flex-wrap: wrap;
  }

  .setting-row label {
    min-width: 100%;
  }
}
</style>
