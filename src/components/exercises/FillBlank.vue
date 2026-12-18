<script setup lang="ts">
import { ref } from 'vue'
import type { FillBlankExercise } from '@/services/exerciseEngine'
import type { Word } from '@/types'

const props = defineProps<{ exercise: FillBlankExercise }>()

const emit = defineEmits<{
  result: [{ exerciseId: string; correct: boolean; selectedWordId: string }]
}>()

const selected = ref<Word | null>(null)
const submitted = ref(false)

function selectOption(word: Word) {
  if (submitted.value) return
  selected.value = word
  submitted.value = true
  const correct = word.id === props.exercise.correctWordId
  emit('result', { exerciseId: '', correct, selectedWordId: word.id })
}

function isCorrect(word: Word) {
  return submitted.value && word.id === props.exercise.correctWordId
}

function isWrong(word: Word) {
  return submitted.value && selected.value?.id === word.id && word.id !== props.exercise.correctWordId
}

const parts = props.exercise.sentenceWithBlank.split('___')
</script>

<template>
  <div class="fill-blank">
    <p class="sentence">
      <span v-for="(part, i) in parts" :key="i">
        <span>{{ part }}</span>
        <span
          v-if="i < parts.length - 1"
          class="blank"
          :class="{ filled: submitted, correct: submitted && selected?.id === exercise.correctWordId, wrong: submitted && selected?.id !== exercise.correctWordId }"
          data-testid="blank"
        >{{ submitted ? selected?.german : '___' }}</span>
      </span>
    </p>

    <div class="options">
      <button
        v-for="word in exercise.options"
        :key="word.id"
        class="option-btn"
        :class="{ correct: isCorrect(word), wrong: isWrong(word) }"
        :disabled="submitted"
        data-testid="option-btn"
        @click="selectOption(word)"
      >
        {{ word.german }}
      </button>
    </div>

    <div v-if="submitted" class="feedback">
      <span v-if="selected?.id === exercise.correctWordId" class="feedback-correct">Correct!</span>
      <span v-else class="feedback-wrong">
        Incorrect. The answer is <strong>{{ exercise.options.find(w => w.id === exercise.correctWordId)?.german }}</strong>.
      </span>
    </div>
  </div>
</template>

<style scoped>
.fill-blank {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.sentence {
  font-size: 1.2rem;
  color: var(--color-ink);
  line-height: 1.8;
  margin: 0;
  text-align: center;
}

.blank {
  display: inline-block;
  min-width: 80px;
  padding: 0.1rem 0.5rem;
  border-bottom: 2px solid var(--color-primary);
  color: var(--color-primary);
  font-weight: 600;
  text-align: center;
  margin: 0 0.15rem;
  transition: all 0.2s;
}

.blank.filled.correct {
  color: #065f46;
  border-color: #34d399;
  background: #d1fae5;
  border-radius: 0;
}

.blank.filled.wrong {
  color: #991b1b;
  border-color: #f87171;
  background: #fee2e2;
  border-radius: 0;
  animation: shake 0.4s ease;
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}

.options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.option-btn {
  padding: 0.75rem 1rem;
  border: 2px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 1rem;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
  font-weight: 500;
}

.option-btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.option-btn.correct {
  border-color: #34d399;
  background: #d1fae5;
  color: #065f46;
}

.option-btn.wrong {
  border-color: #f87171;
  background: #fee2e2;
  color: #991b1b;
  animation: shake 0.4s ease;
}

.option-btn:disabled {
  cursor: default;
}

.feedback {
  text-align: center;
  font-size: 1rem;
  font-weight: 500;
  padding: 0.5rem;
}

.feedback-correct {
  color: #065f46;
}

.feedback-wrong {
  color: #991b1b;
}

@media (max-width: 480px) {
  .options {
    grid-template-columns: 1fr;
  }

  .option-btn {
    padding: 0.65rem 0.75rem;
    font-size: 16px;
  }
}
</style>
