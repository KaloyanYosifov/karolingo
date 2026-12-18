<script setup lang="ts">
import { ref, computed } from 'vue'
import type { FrenzySession, FrenzyCardResult, Flashcard } from '@/types'

const props = defineProps<{
  session: FrenzySession | null
  incorrectCards: Array<FrenzyCardResult & { card: Flashcard | null }>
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
  color: var(--color-ink);
  margin: 0;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  gap: 0.75rem;
}

.stat-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.score-card {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.stat-big {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-ink);
}

.score-card .stat-big {
  color: var(--color-primary);
}

.stat-label {
  font-size: 0.7rem;
  color: var(--ink-faint);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.result-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.btn-review {
  width: 100%;
  padding: 0.85rem;
  background: var(--color-surface);
  color: #ef4444;
  border: 2px solid #ef4444;
  border-radius: 0;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
}

.btn-done {
  width: 100%;
  padding: 0.85rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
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
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--color-text-muted);
  font-family: inherit;
}

.mistake-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.mistake-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid #ef4444;
  border-radius: 0;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.mistake-front {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-ink);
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
  color: var(--ink-faint);
  text-transform: uppercase;
  margin-right: 0.25rem;
}

.btn-got-it {
  align-self: flex-end;
  padding: 0.4rem 1rem;
  background: #f0f0f0;
  border: none;
  border-radius: 0;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--color-text-muted);
  font-family: inherit;
  min-height: 44px;
}

.btn-got-it:hover {
  background: var(--color-border);
}

.all-reviewed {
  text-align: center;
  padding: 2rem;
  color: var(--ink-faint);
}

@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
