<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useFlashcardStore } from '@/stores/flashcard'
import { usePronunciationAttempt } from '@/composables/usePronunciationAttempt'
import SpeakingCard from '@/components/speaking/SpeakingCard.vue'
import PronunciationFeedback from '@/components/speaking/PronunciationFeedback.vue'
import SpeakingResults from '@/components/speaking/SpeakingResults.vue'
import type { Flashcard, PronunciationResult, SpeakingItem } from '@/types'

const router = useRouter()
const route = useRoute()
const store = useFlashcardStore()

const deckId = route.params.deckId as string
const deck = computed(() => store.decks.get(deckId))

const queue = ref<Flashcard[]>([])
const index = ref(0)
const results = ref<PronunciationResult[]>([])
const finished = ref(false)

const { processing, errorMsg, result, tip, score, reset } = usePronunciationAttempt()

const current = computed(() => queue.value[index.value])
const total = computed(() => queue.value.length)
const isLast = computed(() => index.value >= queue.value.length - 1)
const progress = computed(() =>
  queue.value.length > 0 ? (index.value / queue.value.length) * 100 : 0,
)

// Phrase cards store a multi-line back ("meaning\n\nexample\ntranslation"); the recall
// prompt only needs the meaning. Word cards have a single-line back (a no-op here).
function cardPrompt(card: Flashcard): string {
  return card.back.split('\n').map((l) => l.trim()).find(Boolean) ?? card.back
}

const currentItem = computed<SpeakingItem | undefined>(() =>
  current.value
    ? { id: current.value.id, german: current.value.front, english: cardPrompt(current.value), source: 'flashcard' }
    : undefined,
)

function buildQueue() {
  // Most overdue first (oldest dueDate), then hardest (lowest ease) — Frenzy's ordering.
  queue.value = [...store.getDueCards(deckId)].sort((a, b) => {
    const due = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    return due !== 0 ? due : a.efactor - b.efactor
  })
  index.value = 0
  results.value = []
  finished.value = false
  reset()
}

onMounted(buildQueue)

async function handleRecord(blob: Blob) {
  const card = current.value
  if (!card) return
  await score(card.front, blob, card.id)
}

function retry() {
  reset()
}

function next() {
  const card = current.value
  if (card && result.value) {
    store.reviewCard(card.id, result.value.quality)
    results.value.push(result.value)
  }
  reset()
  if (isLast.value) finished.value = true
  else index.value++
}

function exit() {
  router.push('/flashcards')
}
</script>

<template>
  <div class="speak-view">
    <SpeakingResults
      v-if="finished"
      :results="results"
      @again="buildQueue"
      @home="exit"
    />

    <div v-else-if="queue.length === 0" class="empty">
      <p>No cards due for review in this deck.</p>
      <button class="btn-primary" @click="exit">Back to Decks</button>
    </div>

    <template v-else-if="current">
      <header class="speak-header">
        <button class="btn-exit" @click="exit">← Exit</button>
        <div class="progress-wrap">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: progress + '%' }" />
          </div>
          <span class="progress-text">{{ index + 1 }} / {{ total }}</span>
        </div>
      </header>

      <div class="deck-label">{{ deck?.name }} · Speak</div>

      <p v-if="errorMsg" class="error-banner" role="alert">{{ errorMsg }}</p>

      <SpeakingCard
        v-if="!result && currentItem"
        :key="current.id"
        :item="currentItem"
        mode="recall"
        :busy="processing"
        @record="handleRecord"
        @error="errorMsg = $event"
      />

      <PronunciationFeedback
        v-else-if="result"
        :result="result"
        :tip="tip"
        :is-last="isLast"
        @retry="retry"
        @next="next"
      />
    </template>
  </div>
</template>

<style scoped>
.speak-view {
  max-width: 700px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.speak-header {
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

.error-banner {
  background: #fee2e2;
  color: #991b1b;
  padding: 0.6rem 0.8rem;
  border: 1px solid #f87171;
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
  .speak-view {
    gap: 1rem;
  }

  .speak-header {
    gap: 0.5rem;
  }
}
</style>
