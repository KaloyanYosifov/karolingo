<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExerciseStore } from '@/stores/exercise'
import SentenceBuilder from '@/components/exercises/SentenceBuilder.vue'
import WordMatcher from '@/components/exercises/WordMatcher.vue'
import FillBlank from '@/components/exercises/FillBlank.vue'
import wordsData from '@/data/words.json'
import sentencesData from '@/data/sentences.json'
import { generateFillBlank, generateReverseExercise } from '@/services/exerciseEngine'
import type { Word, Sentence } from '@/types'
import type { FillBlankExercise } from '@/services/exerciseEngine'
import ExerciseChatPanel from '@/components/corrections/ExerciseChatPanel.vue'

const router = useRouter()
const exerciseStore = useExerciseStore()

const words = wordsData as Word[]
const sentences = sentencesData as Sentence[]

const wordMap = new Map(words.map((w) => [w.id, w]))

const currentIndex = ref(0)
const sessionStarted = ref(false)
const loading = ref(true)
const exerciseSubmitted = ref(false)
const lastWrongResult = ref<{ exercisePrompt: string; correctAnswer: string; userAnswer: string } | null>(null)

const session = computed(() => exerciseStore.currentSession)
const total = computed(() => session.value.length)
const current = computed(() => session.value[currentIndex.value])
const progress = computed(() => (total.value > 0 ? (currentIndex.value / total.value) * 100 : 0))

const matchWords = computed(() => {
  if (!current.value) return []
  const allWordIds = [...current.value.sentence.words, ...current.value.sentence.distractors]
  return allWordIds.map((id) => wordMap.get(id)).filter(Boolean) as Word[]
})

const fillBlankExercise = computed<FillBlankExercise | null>(() => {
  if (!current.value || current.value.type !== 'fill-blank') return null
  return generateFillBlank(current.value.sentence, words)
})

function onKeyDown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement)?.tagName
  if (e.code === 'Enter' && exerciseSubmitted.value && tag !== 'INPUT' && tag !== 'TEXTAREA') {
    nextExercise()
  }
  if (e.code === 'Escape') {
    router.push('/')
  }
}

onMounted(() => {
  if (session.value.length === 0) {
    exerciseStore.startSession(sentences, words)
  }
  sessionStarted.value = true
  loading.value = false
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})

function handleSentenceResult(result: { exerciseId: string; correct: boolean; userAnswer: string }) {
  exerciseStore.submitAnswer(result.exerciseId, result.userAnswer, result.correct)
  exerciseSubmitted.value = true
  if (!result.correct && current.value) {
    const isReverse = current.value.type === 'reverse'
    lastWrongResult.value = {
      exercisePrompt: isReverse
        ? `Translate to English: "${current.value.sentence.german}"`
        : `Build the German sentence for: "${current.value.sentence.english}"`,
      correctAnswer: isReverse ? current.value.sentence.english : current.value.sentence.german,
      userAnswer: result.userAnswer,
    }
  }
}

function handleMatchResult(result: { correct: number; total: number; accuracy: number }) {
  if (!current.value) return
  exerciseStore.submitAnswer(current.value.id, 'match-complete', result.accuracy === 1)
  exerciseSubmitted.value = true
}

function handleFillBlankResult(result: { exerciseId: string; correct: boolean; selectedWordId: string }) {
  if (!current.value) return
  exerciseStore.submitAnswer(current.value.id, result.selectedWordId, result.correct)
  exerciseSubmitted.value = true
  if (!result.correct && fillBlankExercise.value) {
    const correctWord = wordMap.get(fillBlankExercise.value.correctWordId)
    const userWord = wordMap.get(result.selectedWordId)
    lastWrongResult.value = {
      exercisePrompt: fillBlankExercise.value.sentenceWithBlank,
      correctAnswer: correctWord?.german ?? fillBlankExercise.value.correctWordId,
      userAnswer: userWord?.german ?? result.selectedWordId,
    }
  }
}

function nextExercise() {
  exerciseSubmitted.value = false
  lastWrongResult.value = null
  if (currentIndex.value < total.value - 1) {
    currentIndex.value++
  } else {
    finishSession()
  }
}

function finishSession() {
  exerciseStore.completeSession()
  router.push('/exercises/results')
}

function getTypeBadge(type: string): string {
  const badges: Record<string, string> = {
    'sentence-build': 'Sentence Building',
    'match': 'Word Matching',
    'fill-blank': 'Fill in the Blank',
    'reverse': 'Reverse Translation',
  }
  return badges[type] ?? type
}
</script>

<template>
  <div class="exercise-view">
    <div v-if="loading" class="loading">
      <div class="loading-spinner" />
      <p>Loading exercises...</p>
    </div>

    <div v-else-if="total === 0" class="empty-session">
      <p>No exercises available. Please check your settings.</p>
      <button class="btn-primary" @click="router.push('/')">Go Home</button>
    </div>

    <template v-else>
      <header class="exercise-header">
        <div class="progress-bar-wrap">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: progress + '%' }" />
          </div>
          <span class="progress-text">{{ currentIndex + 1 }} / {{ total }}</span>
        </div>
        <button class="btn-exit" @click="router.push('/')">✕ Exit</button>
      </header>

      <main class="exercise-main">
        <div v-if="current" :key="current.id" class="exercise-card">
          <div class="exercise-type-badge">{{ getTypeBadge(current.type) }}</div>

          <SentenceBuilder
            v-if="current.type === 'sentence-build'"
            :sentence="current.sentence"
            :words="words"
            @result="handleSentenceResult"
          />

          <SentenceBuilder
            v-else-if="current.type === 'reverse'"
            :sentence="current.sentence"
            :words="words"
            :reverse="true"
            @result="handleSentenceResult"
          />

          <WordMatcher
            v-else-if="current.type === 'match'"
            :words="matchWords.length >= 2 ? matchWords : words.slice(0, 4)"
            @result="handleMatchResult"
          />

          <FillBlank
            v-else-if="current.type === 'fill-blank' && fillBlankExercise"
            :exercise="fillBlankExercise"
            @result="handleFillBlankResult"
          />

          <SentenceBuilder
            v-else
            :sentence="current.sentence"
            :words="words"
            @result="handleSentenceResult"
          />

          <div class="next-controls">
            <button
              class="btn-next"
              :disabled="!exerciseSubmitted && current.type !== 'match'"
              @click="nextExercise"
            >
              {{ currentIndex < total - 1 ? 'Next →' : 'Finish Session' }}
            </button>
          </div>

          <ExerciseChatPanel
            v-if="exerciseSubmitted && lastWrongResult"
            :exercise-prompt="lastWrongResult.exercisePrompt"
            :correct-answer="lastWrongResult.correctAnswer"
            :user-answer="lastWrongResult.userAnswer"
          />
        </div>
      </main>
    </template>
  </div>
</template>

<style scoped>
.exercise-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.loading,
.empty-session {
  text-align: center;
  padding: 4rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e0e0e0;
  border-top-color: #4361ee;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.exercise-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.progress-bar-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #4361ee;
  border-radius: 4px;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 0.85rem;
  color: #666;
  white-space: nowrap;
}

.btn-exit {
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  background: transparent;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  cursor: pointer;
  color: #888;
}

.btn-exit:hover {
  background: #f8f9fa;
  color: #333;
}

.exercise-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 16px;
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.exercise-type-badge {
  display: inline-flex;
  align-items: center;
  background: #e0e7ff;
  color: #4361ee;
  border-radius: 20px;
  padding: 0.25rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  align-self: flex-start;
}

.next-controls {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.5rem;
  border-top: 1px solid #f0f0f0;
}

.btn-next {
  padding: 0.65rem 1.75rem;
  background: #4361ee;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-next:hover:not(:disabled) {
  background: #3451d4;
}

.btn-next:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  padding: 0.75rem 2rem;
  background: #4361ee;
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 480px) {
  .exercise-card {
    padding: var(--card-padding);
    gap: 1rem;
    border-radius: 12px;
  }

  .exercise-header {
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .btn-next {
    width: 100%;
    text-align: center;
  }

  .next-controls {
    justify-content: stretch;
  }
}
</style>
