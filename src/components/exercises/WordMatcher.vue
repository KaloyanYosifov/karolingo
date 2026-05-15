<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import type { Word } from '@/types'
import { generateMatchExercise } from '@/services/exerciseEngine'

const props = defineProps<{ words: Word[] }>()

const emit = defineEmits<{
  result: [{ correct: number; total: number; accuracy: number; timeMs: number }]
}>()

const exercise = generateMatchExercise(props.words, Math.min(props.words.length, 6))
const germanColumn = ref([...exercise.german])
const englishColumn = ref([...exercise.english])

const selectedGerman = ref<Word | null>(null)
const selectedEnglish = ref<Word | null>(null)
const matchedIds = ref<Set<string>>(new Set())
const wrongPair = ref<string | null>(null)

const correctCount = ref(0)
const totalPairs = exercise.german.length

const startTime = Date.now()
const elapsed = ref(0)
const timer = setInterval(() => {
  elapsed.value = Math.floor((Date.now() - startTime) / 1000)
}, 1000)

onUnmounted(() => clearInterval(timer))

const formattedTime = computed(() => {
  const m = Math.floor(elapsed.value / 60)
  const s = elapsed.value % 60
  return `${m}:${s.toString().padStart(2, '0')}`
})

const allMatched = computed(() => matchedIds.value.size === totalPairs)

function selectGerman(word: Word) {
  if (matchedIds.value.has(word.id) || wrongPair.value) return
  selectedGerman.value = selectedGerman.value?.id === word.id ? null : word
  checkMatch()
}

function selectEnglish(word: Word) {
  if (matchedIds.value.has(word.id) || wrongPair.value) return
  selectedEnglish.value = selectedEnglish.value?.id === word.id ? null : word
  checkMatch()
}

function checkMatch() {
  if (!selectedGerman.value || !selectedEnglish.value) return

  if (selectedGerman.value.id === selectedEnglish.value.id) {
    matchedIds.value.add(selectedGerman.value.id)
    correctCount.value++
    selectedGerman.value = null
    selectedEnglish.value = null

    if (allMatched.value) {
      clearInterval(timer)
      const timeMs = Date.now() - startTime
      emit('result', {
        correct: correctCount.value,
        total: totalPairs,
        accuracy: correctCount.value / totalPairs,
        timeMs,
      })
    }
  } else {
    wrongPair.value = `${selectedGerman.value.id}:${selectedEnglish.value.id}`
    setTimeout(() => {
      wrongPair.value = null
      selectedGerman.value = null
      selectedEnglish.value = null
    }, 800)
  }
}

function isGermanSelected(word: Word) {
  return selectedGerman.value?.id === word.id
}

function isEnglishSelected(word: Word) {
  return selectedEnglish.value?.id === word.id
}

function isWrong(word: Word) {
  if (!wrongPair.value) return false
  const [gId, eId] = wrongPair.value.split(':')
  return word.id === gId || word.id === eId
}
</script>

<template>
  <div class="word-matcher">
    <div class="matcher-header">
      <div class="progress-text">{{ matchedIds.size }} / {{ totalPairs }} matched</div>
      <div class="timer" data-testid="timer">⏱ {{ formattedTime }}</div>
    </div>

    <div v-if="allMatched" class="complete-overlay">
      <div class="complete-message">
        <div class="complete-icon">🎉</div>
        <p>All matched! Great job!</p>
        <p class="complete-stats">Time: {{ formattedTime }} · Accuracy: 100%</p>
      </div>
    </div>

    <div class="columns" :class="{ 'shake-active': wrongPair }">
      <div class="german-column">
        <div class="column-label">German</div>
        <button
          v-for="word in germanColumn"
          :key="word.id"
          class="match-tile german-tile"
          :class="{
            matched: matchedIds.has(word.id),
            selected: isGermanSelected(word),
            wrong: isWrong(word) && !matchedIds.has(word.id),
          }"
          :disabled="matchedIds.has(word.id)"
          @click="selectGerman(word)"
        >
          {{ word.german }}
        </button>
      </div>

      <div class="english-column">
        <div class="column-label">English</div>
        <button
          v-for="word in englishColumn"
          :key="word.id"
          class="match-tile english-tile"
          :class="{
            matched: matchedIds.has(word.id),
            selected: isEnglishSelected(word),
            wrong: isWrong(word) && !matchedIds.has(word.id),
          }"
          :disabled="matchedIds.has(word.id)"
          @click="selectEnglish(word)"
        >
          {{ word.english }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.word-matcher {
  position: relative;
}

.matcher-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  color: #666;
  font-weight: 500;
}

.columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

.column-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #888;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 0.5rem;
}

.match-tile {
  display: block;
  width: 100%;
  padding: 0.75rem 1rem;
  margin-bottom: 0.5rem;
  background: #fff;
  border: 2px solid #d0d7de;
  border-radius: 10px;
  cursor: pointer;
  font-size: 0.95rem;
  font-family: inherit;
  text-align: center;
  transition: all 0.15s;
  min-height: 44px;
}

.match-tile:hover:not(:disabled) {
  border-color: #4361ee;
  background: #f0f3ff;
}

.match-tile.selected {
  border-color: #4361ee;
  background: #4361ee;
  color: white;
}

.match-tile.matched {
  border-color: #34d399;
  background: #d1fae5;
  color: #065f46;
  opacity: 0.7;
  cursor: default;
}

.match-tile.wrong {
  border-color: #f87171;
  background: #fee2e2;
  animation: shake 0.4s ease;
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}

.complete-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  z-index: 10;
}

.complete-message {
  text-align: center;
}

.complete-icon {
  font-size: 3rem;
  margin-bottom: 0.5rem;
}

.complete-stats {
  font-size: 0.85rem;
  color: #666;
  margin-top: 0.5rem;
}

@media (max-width: 480px) {
  .columns {
    gap: 0.75rem;
  }

  .match-tile {
    padding: 0.6rem 0.75rem;
    font-size: 0.9rem;
  }
}
</style>
