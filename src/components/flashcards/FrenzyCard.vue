<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import type { Flashcard } from '@/types'
import { generateDistractors } from '@/services/frenzyEngine'
import { shuffle } from '@/utils/shuffle'

const props = defineProps<{
  card: Flashcard
  timerDuration: number
  answerMode: 'auto' | 'recognition' | 'recall'
  promptField: 'front' | 'back'
  answerField: 'front' | 'back'
  cardPool: Flashcard[]
}>()

const emit = defineEmits<{
  answer: [userAnswer: string]
  timeout: []
}>()

const typedAnswer = ref('')
const timerExpired = ref(false)
const answered = ref(false)
let timeoutId: ReturnType<typeof setTimeout> | null = null

const useRecognition = computed(() => {
  if (props.answerMode === 'recognition') return true
  if (props.answerMode === 'recall') return false
  return props.card.efactor < 2.0 || props.card.repetition < 3
})

const choices = computed(() => {
  if (!useRecognition.value) return [] as string[]
  const distractors = generateDistractors(props.card, props.cardPool, 3, props.answerField)
  const correctAnswer = props.card[props.answerField]
  return shuffle([correctAnswer, ...distractors])
})

onMounted(() => {
  timeoutId = setTimeout(() => {
    if (!answered.value) {
      timerExpired.value = true
      emit('timeout')
    }
  }, props.timerDuration * 1000)
})

onBeforeUnmount(() => {
  if (timeoutId) clearTimeout(timeoutId)
})

function selectChoice(choice: string) {
  if (answered.value) return
  answered.value = true
  if (timeoutId) clearTimeout(timeoutId)
  emit('answer', choice)
}

function submitTyped() {
  if (answered.value || !typedAnswer.value.trim()) return
  answered.value = true
  if (timeoutId) clearTimeout(timeoutId)
  emit('answer', typedAnswer.value)
}

function onKeydown(e: KeyboardEvent) {
  if (answered.value) return
  if (useRecognition.value && e.key >= '1' && e.key <= '4') {
    const idx = parseInt(e.key) - 1
    if (idx < choices.value.length) {
      selectChoice(choices.value[idx]!)
    }
  }
  if (!useRecognition.value && e.key === 'Enter') {
    submitTyped()
  }
  if (e.key === 'Escape') {
    e.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="frenzy-card">
    <div class="timer-bar">
      <div
        class="timer-fill"
        :style="{ animationDuration: timerDuration + 's' }"
      />
    </div>

    <div class="card-front">
      <span class="card-text">{{ card[promptField] }}</span>
    </div>

    <!-- Recognition mode -->
    <div v-if="useRecognition" class="choices">
      <button
        v-for="(choice, idx) in choices"
        :key="idx"
        class="choice-btn"
        :disabled="answered"
        @click="selectChoice(choice)"
      >
        <span class="choice-num">{{ idx + 1 }}</span>
        {{ choice }}
      </button>
    </div>

    <!-- Recall mode -->
    <form v-else class="recall-input" @submit.prevent="submitTyped">
      <input
        v-model="typedAnswer"
        type="text"
        placeholder="Type your answer..."
        autofocus
        :disabled="answered"
        class="answer-field"
      />
      <button type="submit" class="btn-submit" :disabled="answered || !typedAnswer.trim()">
        Go
      </button>
    </form>
  </div>
</template>

<style scoped>
.frenzy-card {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.timer-bar {
  height: 6px;
  background: var(--color-border);
  border-radius: 0;
  overflow: hidden;
}

.timer-fill {
  height: 100%;
  background: var(--color-action);
  border-radius: 0;
  animation: countdown linear forwards;
  transform-origin: left;
}

@keyframes countdown {
  from { width: 100%; }
  to { width: 0%; }
}

.card-front {
  background: var(--color-surface);
  border: var(--border-w) solid var(--ink);
  box-shadow: var(--shadow-offset);
  border-radius: 0;
  padding: 2.5rem 1.5rem;
  text-align: center;
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-text {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.choice-btn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  border-radius: 0;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s, background 0.15s;
  font-family: inherit;
  min-height: 44px;
}

.choice-btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.choice-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.choice-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-faint);
  flex-shrink: 0;
}

.recall-input {
  display: flex;
  gap: 0.5rem;
}

.answer-field {
  flex: 1;
  padding: 0.85rem 1rem;
  border: 2px solid var(--color-border);
  border-radius: 0;
  font-size: 1rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.answer-field:focus {
  border-color: var(--color-primary);
}

.btn-submit {
  padding: 0.85rem 1.5rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  min-width: 44px;
}

.btn-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .card-front {
    padding: 2rem 1rem;
    min-height: 100px;
  }

  .card-text {
    font-size: 1.3rem;
  }

  .choice-btn {
    padding: 0.75rem;
  }
}
</style>
