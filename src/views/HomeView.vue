<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useExerciseStore } from '@/stores/exercise'
import { useFlashcardStore } from '@/stores/flashcard'

const router = useRouter()
const exerciseStore = useExerciseStore()
const flashcardStore = useFlashcardStore()

const totalCompleted = computed(() => exerciseStore.sessionHistory.reduce((sum, s) => sum + s.total, 0))
const overallAccuracy = computed(() => {
  const sessions = exerciseStore.sessionHistory
  if (sessions.length === 0) return null
  const totalCorrect = sessions.reduce((sum, s) => sum + s.correct, 0)
  const total = sessions.reduce((sum, s) => sum + s.total, 0)
  return total > 0 ? Math.round((totalCorrect / total) * 100) : null
})
const reviewCount = computed(() => exerciseStore.getReviewItems().length)
const totalDueFlashcards = computed(() => {
  let count = 0
  for (const [did] of flashcardStore.decks) {
    count += flashcardStore.getDueCards(did).length
  }
  return count
})

function startPractice() {
  router.push('/exercises')
}
</script>

<template>
  <div class="home-view">
    <header class="home-header">
      <h1>🇩🇪 German B1 Learning</h1>
      <p class="subtitle">Practice German at B1 level with interactive exercises and AI conversations.</p>
    </header>

    <section class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">{{ totalCompleted }}</span>
        <span class="stat-label">Exercises Completed</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{{ overallAccuracy !== null ? overallAccuracy + '%' : '—' }}</span>
        <span class="stat-label">Overall Accuracy</span>
      </div>
      <div class="stat-card" :class="{ highlight: reviewCount > 0 }">
        <span class="stat-value">{{ reviewCount }}</span>
        <span class="stat-label">Needs Review</span>
      </div>
      <div class="stat-card" :class="{ highlight: totalDueFlashcards > 0 }">
        <span class="stat-value">{{ totalDueFlashcards }}</span>
        <span class="stat-label">Flashcards Due</span>
      </div>
    </section>

    <section class="actions">
      <button class="btn-primary" @click="startPractice">
        Start Practice
      </button>
      <button class="btn-secondary" @click="router.push('/flashcards')">
        {{ totalDueFlashcards > 0 ? `Review ${totalDueFlashcards} Due Cards` : 'Flashcards' }}
      </button>
    </section>

    <section class="quick-links">
      <h2>Quick Access</h2>
      <div class="links-grid">
        <button class="link-card" @click="router.push('/chat')">
          <span class="link-icon">💬</span>
          <span>Chat with AI Teacher</span>
        </button>
        <button class="link-card" @click="router.push('/phrases')">
          <span class="link-icon">💡</span>
          <span>Browse Phrases</span>
        </button>
        <button class="link-card" @click="router.push('/import')">
          <span class="link-icon">📥</span>
          <span>Import Content</span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.home-header {
  text-align: center;
  margin-bottom: 2rem;
}

h1 {
  font-size: 2rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
}

.subtitle {
  color: #666;
  font-size: 1.05rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  padding: 1.25rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.stat-card.highlight {
  border-color: #f59e0b;
  background: #fffbeb;
}

.stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: #4361ee;
}

.stat-label {
  font-size: 0.8rem;
  color: #888;
}

.actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
  margin-bottom: 2.5rem;
}

.btn-primary {
  padding: 0.85rem 2.5rem;
  font-size: 1.1rem;
  background: #4361ee;
  color: white;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font-weight: 600;
  transition: background 0.2s;
}

.btn-primary:hover {
  background: #3451d4;
}

.btn-secondary {
  padding: 0.85rem 2rem;
  font-size: 1rem;
  background: white;
  color: #4361ee;
  border: 2px solid #4361ee;
  border-radius: 10px;
  cursor: pointer;
  font-weight: 600;
  transition: background 0.2s;
}

.btn-secondary:hover {
  background: #f0f3ff;
}

.quick-links h2 {
  font-size: 1.2rem;
  font-weight: 600;
  margin-bottom: 1rem;
  color: #333;
}

.links-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.75rem;
}

.link-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1.25rem 1rem;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  cursor: pointer;
  font-size: 0.9rem;
  text-align: center;
  transition: border-color 0.2s, background 0.2s;
  font-family: inherit;
}

.link-card:hover {
  border-color: #4361ee;
  background: #f0f3ff;
}

.link-icon {
  font-size: 1.75rem;
}

@media (max-width: 600px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--grid-gap);
  }

  .actions {
    flex-direction: column;
    align-items: stretch;
  }

  .links-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .home-view {
    padding: 0;
  }

  .home-header {
    margin-bottom: 1.25rem;
  }

  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--grid-gap);
  }

  .stat-card {
    padding: var(--card-padding);
  }

  .stat-value {
    font-size: 1.5rem;
  }

  .btn-primary,
  .btn-secondary {
    padding: 0.75rem 1.5rem;
    font-size: 1rem;
  }

  .link-card {
    padding: var(--card-padding);
  }
}
</style>
