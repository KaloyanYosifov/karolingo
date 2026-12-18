<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useExerciseStore } from '@/stores/exercise'
import ExerciseChatPanel from '@/components/corrections/ExerciseChatPanel.vue'

const router = useRouter()
const exerciseStore = useExerciseStore()

const lastSession = computed(() => {
  const history = exerciseStore.sessionHistory
  return history.length > 0 ? history[history.length - 1] : null
})

const accuracyPct = computed(() =>
  lastSession.value ? Math.round(lastSession.value.accuracy * 100) : 0,
)

function reviewMistakes() {
  router.push('/exercises')
}

function newSession() {
  router.push('/')
}
</script>

<template>
  <div class="results-view">
    <div v-if="!lastSession" class="no-session">
      <p>No session data available.</p>
      <button class="btn-primary" @click="router.push('/')">Go Home</button>
    </div>

    <template v-else>
      <header class="results-header">
        <div class="score-circle" :class="accuracyPct >= 70 ? 'good' : 'needs-work'">
          <span class="score-number">{{ accuracyPct }}%</span>
          <span class="score-label">Accuracy</span>
        </div>
        <div class="score-stats">
          <div class="stat">
            <span class="stat-value">{{ lastSession.correct }}</span>
            <span class="stat-label">Correct</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ lastSession.total - lastSession.correct }}</span>
            <span class="stat-label">Wrong</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ lastSession.total }}</span>
            <span class="stat-label">Total</span>
          </div>
        </div>
      </header>

      <section v-if="lastSession.mistakes.length > 0" class="mistakes-section">
        <h2>Review Mistakes</h2>
        <ul class="mistakes-list">
          <li v-for="mistake in lastSession.mistakes" :key="mistake.exerciseId" class="mistake-item">
            <div class="mistake-wrong">
              <span class="mistake-label">Your answer:</span>
              <span class="mistake-text wrong">{{ mistake.userAnswer || '(empty)' }}</span>
            </div>
            <div class="mistake-correct">
              <span class="mistake-label">Correct:</span>
              <span class="mistake-text correct">{{ mistake.correctAnswer }}</span>
            </div>
          </li>
        </ul>
      </section>

      <div v-else class="perfect-message">
        🎉 Perfect score! Excellent work!
      </div>

      <ExerciseChatPanel
        v-if="lastSession.mistakes.length > 0"
        :exercise-prompt="`${lastSession.mistakes[0]?.exerciseType ?? 'exercise'} — translate correctly`"
        :correct-answer="lastSession.mistakes[0]?.correctAnswer ?? ''"
        :user-answer="lastSession.mistakes[0]?.userAnswer ?? ''"
      />

      <div class="actions">
        <button v-if="lastSession.mistakes.length > 0" class="btn-secondary" @click="reviewMistakes">
          Review Mistakes
        </button>
        <button class="btn-primary" @click="newSession">New Session</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.results-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.no-session {
  text-align: center;
  padding: 3rem;
}

.results-header {
  display: flex;
  align-items: center;
  gap: 2rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 2rem;
  margin-bottom: 1.5rem;
}

.score-circle {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.score-circle.good {
  background: #d1fae5;
  border: 4px solid #34d399;
}

.score-circle.needs-work {
  background: #fee2e2;
  border: 4px solid #f87171;
}

.score-number {
  font-size: 2rem;
  font-weight: 700;
  color: var(--color-ink);
}

.score-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.score-stats {
  display: flex;
  gap: 2rem;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--color-primary);
}

.stat-label {
  font-size: 0.8rem;
  color: var(--ink-faint);
}

.mistakes-section h2 {
  font-size: 1.2rem;
  font-weight: 600;
  margin-bottom: 1rem;
}

.mistakes-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.mistake-item {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.mistake-wrong,
.mistake-correct {
  display: flex;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.mistake-label {
  color: var(--ink-faint);
  flex-shrink: 0;
}

.mistake-text.wrong {
  color: #dc2626;
  text-decoration: line-through;
}

.mistake-text.correct {
  color: #059669;
  font-weight: 600;
}

.perfect-message {
  text-align: center;
  font-size: 1.3rem;
  padding: 2rem;
  background: #d1fae5;
  border-radius: 0;
  margin-bottom: 1.5rem;
}

.actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
  margin-top: 1.5rem;
}

.btn-primary,
.btn-secondary {
  padding: 0.75rem 2rem;
  font-size: 1rem;
  border-radius: 0;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background: var(--color-action);
  color: white;
  border: none;
}

.btn-primary:hover {
  background: var(--color-action-hover);
}

.btn-secondary {
  background: var(--color-surface);
  color: var(--color-primary);
  border: 2px solid var(--color-primary);
}

.btn-secondary:hover {
  background: var(--color-primary-soft);
}

@media (max-width: 480px) {
  .results-header {
    flex-direction: column;
    gap: 1rem;
    padding: var(--card-padding);
  }

  .score-circle {
    width: 100px;
    height: 100px;
  }

  .score-number {
    font-size: 1.5rem;
  }

  .score-stats {
    gap: 1.5rem;
  }

  .stat-value {
    font-size: 1.4rem;
  }

  .actions {
    flex-direction: column;
    align-items: stretch;
  }

  .btn-primary,
  .btn-secondary {
    text-align: center;
  }

  .mistake-item {
    padding: var(--card-padding);
  }
}
</style>
