<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExerciseStore } from '@/stores/exercise'
import { useFlashcardStore } from '@/stores/flashcard'
import { useSpeakingStore } from '@/stores/speaking'
import { voiceAvailable } from '@/services/capabilities'
import wordsData from '@/data/words.json'
import phrasesData from '@/data/phrases.json'
import type { Word, ColloquialPhrase } from '@/types'

const router = useRouter()
const exerciseStore = useExerciseStore()
const flashcardStore = useFlashcardStore()
const speakingStore = useSpeakingStore()

onMounted(() => {
  flashcardStore.seedDefaultDecks(wordsData as Word[], phrasesData as ColloquialPhrase[])
})

const speakingDue = computed(() => speakingStore.dueCount)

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
      <p class="kicker">B1 · Mittelstufe</p>
      <h1>Guten Tag.<br />Let's build fluency.</h1>
      <p class="subtitle">
        Interactive drills, AI conversation partners, and spaced-repetition flashcards — engineered
        for the B1 plateau.
      </p>
    </header>

    <section class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">{{ totalCompleted }}</span>
        <span class="stat-label">Exercises</span>
      </div>
      <div class="stat-card tone-blue">
        <span class="stat-value">{{ overallAccuracy !== null ? overallAccuracy + '%' : '—' }}</span>
        <span class="stat-label">Accuracy</span>
      </div>
      <div class="stat-card" :class="{ highlight: reviewCount > 0 }">
        <span v-if="reviewCount > 0" class="corner-dot"></span>
        <span class="stat-value">{{ reviewCount }}</span>
        <span class="stat-label">Needs Review</span>
      </div>
      <div class="stat-card" :class="{ 'tone-red': totalDueFlashcards > 0 }">
        <span class="stat-value">{{ totalDueFlashcards }}</span>
        <span class="stat-label">Cards Due</span>
      </div>
    </section>

    <section class="actions">
      <button class="btn-primary" @click="startPractice">Start Practice →</button>
      <button class="btn-secondary" @click="router.push('/flashcards')">
        {{ totalDueFlashcards > 0 ? `Review ${totalDueFlashcards} Due Cards` : 'Flashcards' }}
      </button>
    </section>

    <section class="quick-links">
      <h2 class="section-h">Quick Access</h2>
      <div class="links-grid">
        <button class="link-card" @click="router.push('/chat')">
          <span class="link-badge badge-red">💬</span>
          <span>Chat with AI Teacher</span>
        </button>
        <button class="link-card" @click="router.push('/phrases')">
          <span class="link-badge badge-yellow">💡</span>
          <span>Browse Phrases</span>
        </button>
        <button v-if="voiceAvailable" class="link-card" @click="router.push('/speaking')">
          <span class="link-badge badge-red">🗣️</span>
          <span>{{ speakingDue > 0 ? `Speaking · ${speakingDue} due` : 'Speaking Practice' }}</span>
        </button>
        <button class="link-card" @click="router.push('/import')">
          <span class="link-badge badge-blue">📥</span>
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
  margin-bottom: 2.25rem;
}

.kicker {
  font-family: var(--font-display);
  font-weight: 700;
  letter-spacing: 0.3em;
  font-size: 0.72rem;
  text-transform: uppercase;
  color: var(--red);
}

h1 {
  font-size: clamp(2.1rem, 5.5vw, 3.4rem);
  font-weight: 900;
  line-height: 0.96;
  margin: 0.5rem 0 0.75rem;
}

.subtitle {
  color: var(--color-text-muted);
  font-size: 1.05rem;
  font-weight: 500;
  max-width: 48ch;
}

/* one bordered strip of color blocks, Bauhaus style */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0;
  margin-bottom: 2.25rem;
  border: var(--border-w) solid var(--ink);
}

.stat-card {
  background: var(--surface);
  border-right: var(--border-w) solid var(--ink);
  padding: 1.4rem 1.25rem;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.stat-card:last-child {
  border-right: none;
}

.stat-card.tone-blue {
  background: var(--blue);
}
.stat-card.tone-red {
  background: var(--red);
}
.stat-card.tone-blue .stat-value,
.stat-card.tone-red .stat-value {
  color: var(--paper);
}
.stat-card.tone-blue .stat-label,
.stat-card.tone-red .stat-label {
  color: rgba(255, 255, 255, 0.82);
}

.stat-card.highlight {
  background: var(--yellow-soft);
}

.corner-dot {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--yellow);
}

.stat-value {
  font-family: var(--font-display);
  font-size: 2.4rem;
  font-weight: 800;
  line-height: 1;
  color: var(--ink);
}

.stat-label {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
}

.actions {
  display: flex;
  gap: 1.1rem;
  margin-bottom: 2.75rem;
}

.btn-primary,
.btn-secondary {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.05rem;
  padding: 0.95rem 2.25rem;
  border: var(--border-w) solid var(--ink);
  cursor: pointer;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}

.btn-primary {
  background: var(--yellow);
  color: var(--ink);
  box-shadow: var(--shadow-offset);
}

.btn-secondary {
  background: var(--surface);
  color: var(--ink);
}

.btn-primary:hover,
.btn-secondary:hover {
  transform: translate(-2px, -2px);
  box-shadow: 8px 8px 0 var(--ink);
}

.btn-primary:active,
.btn-secondary:active {
  transform: translate(2px, 2px);
  box-shadow: 2px 2px 0 var(--ink);
}

.section-h {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.45rem;
  margin-bottom: 1.1rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.section-h::before {
  content: '';
  width: 30px;
  height: 14px;
  background: var(--blue);
}

.links-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

.link-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.4rem 1.25rem;
  background: var(--surface);
  border: var(--border-w) solid var(--ink);
  cursor: pointer;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 1.02rem;
  text-align: left;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}

.link-card:hover {
  transform: translate(-2px, -2px);
  box-shadow: var(--shadow-offset-sm);
}

.link-badge {
  width: 46px;
  height: 46px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 1.3rem;
  border: var(--border-w) solid var(--ink);
}
.badge-red {
  background: var(--red);
}
.badge-yellow {
  background: var(--yellow);
}
.badge-blue {
  background: var(--blue);
}

@media (max-width: 760px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .stat-card:nth-child(2) {
    border-right: none;
  }
  .stat-card:nth-child(1),
  .stat-card:nth-child(2) {
    border-bottom: var(--border-w) solid var(--ink);
  }
}

@media (max-width: 600px) {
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
    margin-bottom: 1.5rem;
  }

  .stat-value {
    font-size: 1.9rem;
  }
}
</style>
