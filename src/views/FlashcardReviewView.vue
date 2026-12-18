<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useFlashcardStore } from '@/stores/flashcard'
import FlashcardViewComponent from '@/components/flashcards/FlashcardView.vue'
import type { Flashcard } from '@/types'

const router = useRouter()
const route = useRoute()
const store = useFlashcardStore()

const deckId = route.params.deckId as string
const deck = computed(() => store.decks.get(deckId))

const dueCards = ref<Flashcard[]>([])
const currentIndex = ref(0)
const reviewedCount = ref(0)
const correctCount = ref(0)
const done = ref(false)

onMounted(() => {
  dueCards.value = [...store.getDueCards(deckId)]
  if (dueCards.value.length === 0) done.value = true
})

const current = computed(() => dueCards.value[currentIndex.value])
const progress = computed(() =>
  dueCards.value.length > 0 ? (currentIndex.value / dueCards.value.length) * 100 : 0,
)

function onReview(quality: number) {
  if (!current.value) return
  store.reviewCard(current.value.id, quality)
  reviewedCount.value++
  if (quality >= 3) correctCount.value++
  if (currentIndex.value < dueCards.value.length - 1) {
    currentIndex.value++
  } else {
    done.value = true
  }
}
</script>

<template>
  <div class="review-view">
    <div v-if="done" class="completion-screen">
      <div class="completion-icon">🎉</div>
      <h2>Session Complete!</h2>
      <p>Reviewed {{ reviewedCount }} cards · {{ correctCount }} correct</p>
      <button class="btn-primary" @click="router.push('/flashcards')">Back to Decks</button>
    </div>

    <template v-else-if="current">
      <header class="review-header">
        <button class="btn-exit" @click="router.push('/flashcards')">← Exit</button>
        <div class="progress-wrap">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: progress + '%' }" />
          </div>
          <span class="progress-text">{{ currentIndex + 1 }} / {{ dueCards.length }}</span>
        </div>
      </header>

      <div class="deck-label">{{ deck?.name }}</div>

      <FlashcardViewComponent
        :key="current.id"
        :card="current"
        @review="onReview"
      />
    </template>

    <div v-else class="empty">
      <p>No cards due for review in this deck.</p>
      <button class="btn-primary" @click="router.push('/flashcards')">Back to Decks</button>
    </div>
  </div>
</template>

<style scoped>
.review-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.review-header {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.btn-exit {
  background: none;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--color-text-muted);
  white-space: nowrap;
  font-family: inherit;
}

.progress-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: var(--color-border);
  border-radius: 0;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-action);
  border-radius: 0;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.deck-label {
  font-size: 0.85rem;
  color: var(--ink-faint);
  font-weight: 600;
  text-align: center;
}

.completion-screen {
  text-align: center;
  padding: 4rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.completion-icon {
  font-size: 3rem;
}

.completion-screen h2 {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0;
}

.empty {
  text-align: center;
  padding: 3rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.btn-primary {
  padding: 0.7rem 1.75rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

@media (max-width: 480px) {
  .review-view {
    gap: 1rem;
  }

  .review-header {
    gap: 0.5rem;
  }

  .completion-screen {
    padding: 2rem 1rem;
  }
}
</style>
