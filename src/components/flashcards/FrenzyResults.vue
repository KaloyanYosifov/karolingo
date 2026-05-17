<script setup lang="ts">
import { ref, computed } from 'vue'
import type { FrenzySession, FrenzyCardResult, Flashcard, FlashcardDeck } from '@/types'

const props = defineProps<{
  session: FrenzySession | null
  incorrectCards: Array<FrenzyCardResult & { card: Flashcard | null }>
  decks: Map<string, FlashcardDeck>
}>()

const emit = defineEmits<{
  done: []
}>()

const showMistakes = ref(false)
const dismissedCards = ref<Set<string>>(new Set())

const accuracy = computed(() => {
  if (!props.session) return 0
  const total = props.session.results.length
  if (total === 0) return 0
  const correct = props.session.results.filter((r) => r.isCorrect).length
  return Math.round((correct / total) * 100)
})

const timeElapsed = computed(() => {
  if (!props.session) return '0:00'
  const start = new Date(props.session.startedAt).getTime()
  const end = props.session.completedAt
    ? new Date(props.session.completedAt).getTime()
    : Date.now()
  const seconds = Math.round((end - start) / 1000)
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
})

const isMultiDeck = computed(
  () => props.session !== null && props.session.deckIds.length > 1,
)

const deckGroups = computed(() => {
  if (!props.session || !isMultiDeck.value) return []
  const groups = new Map<string, { deck: FlashcardDeck | undefined; results: FrenzyCardResult[] }>()
  for (const result of props.session.results) {
    const card = Array.from(props.decks.values()).length > 0 ? findCardDeck(result.cardId) : undefined
    const deckId = card ?? 'unknown'
    if (!groups.has(deckId)) {
      groups.set(deckId, { deck: props.decks.get(deckId), results: [] })
    }
    groups.get(deckId)!.results.push(result)
  }
  return Array.from(groups.values())
})

function findCardDeck(_cardId: string): string | undefined {
  return props.session?.deckIds[0]
}

const visibleMistakes = computed(() =>
  props.incorrectCards.filter((c) => !dismissedCards.value.has(c.cardId)),
)

function dismissMistake(cardId: string) {
  dismissedCards.value.add(cardId)
  if (visibleMistakes.value.length === 0) {
    showMistakes.value = false
  }
}
</script>

<template>
  <div class="frenzy-results" v-if="session">
    <template v-if="!showMistakes">
      <div class="results-header">
        <h2>Session Complete!</h2>
      </div>

      <div class="stats-grid">
        <div class="stat-card score-card">
          <span class="stat-big">{{ session.score }}</span>
          <span class="stat-label">Total Score</span>
        </div>
        <div class="stat-card">
          <span class="stat-big">{{ accuracy }}%</span>
          <span class="stat-label">Accuracy</span>
        </div>
        <div class="stat-card">
          <span class="stat-big">{{ session.bestStreak }}</span>
          <span class="stat-label">Best Streak</span>
        </div>
        <div class="stat-card">
          <span class="stat-big">{{ session.results.length }}</span>
          <span class="stat-label">Cards</span>
        </div>
        <div class="stat-card">
          <span class="stat-big">{{ timeElapsed }}</span>
          <span class="stat-label">Time</span>
        </div>
      </div>

      <!-- Multi-deck breakdown -->
      <div v-if="isMultiDeck && deckGroups.length > 1" class="deck-breakdown">
        <h3>By Deck</h3>
        <div v-for="group in deckGroups" :key="group.deck?.id ?? 'unknown'" class="deck-group">
          <span class="deck-group-name">{{ group.deck?.name ?? 'Unknown' }}</span>
          <span class="deck-group-stats">
            {{ group.results.filter((r) => r.isCorrect).length }}/{{ group.results.length }} correct
          </span>
        </div>
      </div>

      <div class="result-actions">
        <button
          v-if="incorrectCards.length > 0"
          class="btn-review"
          @click="showMistakes = true"
        >
          Review Mistakes ({{ incorrectCards.length }})
        </button>
        <button class="btn-done" @click="emit('done')">Done</button>
      </div>
    </template>

    <!-- Mistake review -->
    <template v-else>
      <div class="mistakes-header">
        <button class="btn-back-review" @click="showMistakes = false">← Results</button>
        <h2>Review Mistakes</h2>
      </div>

      <div v-if="visibleMistakes.length === 0" class="all-reviewed">
        <p>All mistakes reviewed!</p>
        <button class="btn-done" @click="showMistakes = false">Back to Results</button>
      </div>

      <div v-else class="mistake-list">
        <div
          v-for="item in visibleMistakes"
          :key="item.cardId"
          class="mistake-card"
        >
          <div class="mistake-front">{{ item.card?.front ?? item.cardId }}</div>
          <div class="mistake-divider" />
          <div class="mistake-answer">
            <span class="mistake-label">Correct:</span>
            {{ item.correctAnswer }}
          </div>
          <div v-if="item.userAnswer && !item.timedOut" class="mistake-yours">
            <span class="mistake-label">You said:</span>
            {{ item.userAnswer }}
          </div>
          <div v-else class="mistake-yours timed-out">
            <span class="mistake-label">Timed out</span>
          </div>
          <button class="btn-got-it" @click="dismissMistake(item.cardId)">Got it</button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.frenzy-results {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.results-header {
  text-align: center;
}

.results-header h2 {
  font-size: 1.5rem;
  font-weight: 700;
  color: #1a1a2e;
  margin: 0;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  gap: 0.75rem;
}

.stat-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  padding: 1rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.score-card {
  border-color: #4361ee;
  background: #f0f3ff;
}

.stat-big {
  font-size: 1.5rem;
  font-weight: 800;
  color: #1a1a2e;
}

.score-card .stat-big {
  color: #4361ee;
}

.stat-label {
  font-size: 0.7rem;
  color: #888;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.deck-breakdown {
  background: #f9f9fb;
  border-radius: 12px;
  padding: 1rem;
}

.deck-breakdown h3 {
  font-size: 0.9rem;
  font-weight: 700;
  color: #555;
  margin: 0 0 0.5rem;
}

.deck-group {
  display: flex;
  justify-content: space-between;
  padding: 0.4rem 0;
  border-bottom: 1px solid #eee;
}

.deck-group:last-child {
  border-bottom: none;
}

.deck-group-name {
  font-weight: 600;
  color: #1a1a2e;
}

.deck-group-stats {
  color: #666;
  font-size: 0.85rem;
}

.result-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.btn-review {
  width: 100%;
  padding: 0.85rem;
  background: #fff;
  color: #ef4444;
  border: 2px solid #ef4444;
  border-radius: 12px;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.btn-done {
  width: 100%;
  padding: 0.85rem;
  background: #4361ee;
  color: #fff;
  border: none;
  border-radius: 12px;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.mistakes-header {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.mistakes-header h2 {
  font-size: 1.2rem;
  font-weight: 700;
  margin: 0;
}

.btn-back-review {
  background: none;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: #666;
  font-family: inherit;
}

.mistake-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.mistake-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-left: 4px solid #ef4444;
  border-radius: 12px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mistake-front {
  font-size: 1.15rem;
  font-weight: 700;
  color: #1a1a2e;
}

.mistake-divider {
  height: 1px;
  background: #eee;
}

.mistake-answer {
  color: #22c55e;
  font-weight: 600;
}

.mistake-yours {
  color: #ef4444;
  font-size: 0.9rem;
}

.mistake-yours.timed-out {
  font-style: italic;
  color: #f59e0b;
}

.mistake-label {
  font-size: 0.75rem;
  color: #888;
  text-transform: uppercase;
  margin-right: 0.25rem;
}

.btn-got-it {
  align-self: flex-end;
  padding: 0.4rem 1rem;
  background: #f0f0f0;
  border: none;
  border-radius: 8px;
  font-size: 0.85rem;
  cursor: pointer;
  color: #555;
  font-family: inherit;
  min-height: 44px;
}

.btn-got-it:hover {
  background: #e0e0e0;
}

.all-reviewed {
  text-align: center;
  padding: 2rem;
  color: #888;
}

@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
