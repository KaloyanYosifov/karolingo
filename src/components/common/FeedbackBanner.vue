<script setup lang="ts">
defineProps<{
  correct: boolean
  correctAnswer: string
  userAnswer: string
}>()
</script>

<template>
  <div class="feedback-banner" :class="correct ? 'correct' : 'incorrect'">
    <div class="feedback-icon">{{ correct ? '✓' : '✗' }}</div>
    <div class="feedback-content">
      <div class="feedback-label">{{ correct ? 'Correct!' : 'Incorrect' }}</div>
      <div v-if="!correct" class="feedback-answer">
        <span class="feedback-answer-label">Correct answer:</span>
        <span class="feedback-answer-text">{{ correctAnswer }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.feedback-banner {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-radius: 10px;
  font-weight: 500;
}

.feedback-banner.correct {
  background: #d1fae5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.feedback-banner.incorrect {
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

.feedback-icon {
  font-size: 1.5rem;
  font-weight: 700;
  flex-shrink: 0;
}

.feedback-label {
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 0.25rem;
}

.feedback-answer {
  font-size: 0.9rem;
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.feedback-answer-label {
  opacity: 0.75;
}

.feedback-answer-text {
  font-weight: 600;
}

@media (max-width: 480px) {
  .feedback-banner {
    padding: var(--card-padding);
    gap: 0.75rem;
  }
}
</style>
