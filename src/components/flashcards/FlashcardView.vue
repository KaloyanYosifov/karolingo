<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { Flashcard } from '@/types'

const props = defineProps<{ card: Flashcard }>()
const emit = defineEmits<{ review: [quality: number] }>()

const flipped = ref(false)

function flip() {
  if (!flipped.value) flipped.value = true
}

function onKeyDown(e: KeyboardEvent) {
  if (e.code === 'Space') {
    e.preventDefault()
    flip()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onUnmounted(() => window.removeEventListener('keydown', onKeyDown))

const REVIEW_BUTTONS = [
  { key: 'again', label: 'Again', quality: 0, testId: 'review-again', color: '#ef4444' },
  { key: 'hard', label: 'Hard', quality: 3, testId: 'review-hard', color: '#f97316' },
  { key: 'good', label: 'Good', quality: 4, testId: 'review-good', color: '#22c55e' },
  { key: 'easy', label: 'Easy', quality: 5, testId: 'review-easy', color: '#3b82f6' },
] as const
</script>

<template>
  <div class="flashcard-wrapper" @click="flip">
    <div class="flashcard" :class="{ flipped }">
      <div class="card-face card-front" :class="{ hidden: flipped }">
        <p class="card-text">{{ card.front }}</p>
        <p class="flip-hint">Click or press Space to reveal</p>
      </div>
      <div class="card-face card-back" :class="{ hidden: !flipped }">
        <p v-if="flipped" class="card-text">{{ card.back }}</p>
      </div>
    </div>

    <div v-if="flipped" class="review-buttons" @click.stop>
      <button
        v-for="btn in REVIEW_BUTTONS"
        :key="btn.key"
        class="review-btn"
        :style="{ '--btn-color': btn.color }"
        :data-testid="btn.testId"
        @click="emit('review', btn.quality)"
      >
        {{ btn.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.flashcard-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  cursor: pointer;
  user-select: none;
}

.flashcard {
  width: 100%;
  max-width: 500px;
  height: 220px;
  perspective: 1000px;
  position: relative;
}

.card-face {
  position: absolute;
  inset: 0;
  background: var(--color-surface);
  border: var(--border-w) solid var(--ink);
  box-shadow: var(--shadow-offset);
  border-radius: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  backface-visibility: hidden;
  transition: transform 0.5s ease;
}

.card-front {
  transform: rotateY(0deg);
}

.card-back {
  transform: rotateY(180deg);
}

.flashcard.flipped .card-front {
  transform: rotateY(-180deg);
}

.flashcard.flipped .card-back {
  transform: rotateY(0deg);
}

.card-text {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--color-ink);
  text-align: center;
  margin: 0;
}

.flip-hint {
  font-size: 0.8rem;
  color: #aaa;
  margin-top: 1rem;
  margin-bottom: 0;
}

.review-buttons {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  justify-content: center;
}

.review-btn {
  padding: 0.6rem 1.25rem;
  border: 2px solid var(--btn-color);
  border-radius: 0;
  background: transparent;
  color: var(--btn-color);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}

.review-btn:hover {
  background: var(--btn-color);
  color: #fff;
}

@media (max-width: 480px) {
  .flashcard {
    height: 180px;
  }

  .card-face {
    padding: var(--card-padding);
  }

  .card-text {
    font-size: 1.2rem;
  }

  .review-btn {
    flex: 1;
    min-width: 0;
    text-align: center;
  }
}
</style>
