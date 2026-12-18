<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Word, Sentence } from '@/types'
import WordTile from '@/components/common/WordTile.vue'
import FeedbackBanner from '@/components/common/FeedbackBanner.vue'
import { generateSentenceBuild, generateReverseExercise, checkAnswer } from '@/services/exerciseEngine'
import { checkAnswerWithLLM } from '@/services/llm'
import { useHint } from '@/composables/useHint'

const props = defineProps<{
  sentence: Sentence
  words: Word[]
  reverse?: boolean
}>()

const emit = defineEmits<{
  result: [{ exerciseId: string; correct: boolean; userAnswer: string }]
}>()

// ── mode ─────────────────────────────────────────────────────────────────────

function loadMode(): boolean {
  try { return localStorage.getItem('sb-free-text-mode') === '1' } catch { return false }
}
function saveMode(v: boolean) {
  try { localStorage.setItem('sb-free-text-mode', v ? '1' : '0') } catch { /* ignore */ }
}

const freeTextMode = ref(loadMode())

function toggleMode() {
  freeTextMode.value = !freeTextMode.value
  saveMode(freeTextMode.value)
  reset()
}

// ── tile mode state ───────────────────────────────────────────────────────────

const exercise = computed(() =>
  props.reverse
    ? generateReverseExercise(props.sentence, props.words)
    : generateSentenceBuild(props.sentence, props.words),
)
const arranged = ref<Word[]>([])

const availableTiles = computed(() =>
  exercise.value.tiles.filter((t) => !arranged.value.some((a) => a === t)),
)

// ── free-text state ───────────────────────────────────────────────────────────

const freeInput = ref('')
const llmChecking = ref(false)
const aiExplanation = ref<string | null>(null)
const aiWasUsed = ref(false)

// ── shared state ──────────────────────────────────────────────────────────────

const submitted = ref(false)
const isCorrect = ref(false)
const hintMessage = ref<string | null>(null)

const correctWords = computed(() =>
  props.reverse ? props.sentence.english.split(' ') : props.sentence.german.split(' '),
)
const hint = useHint(correctWords.value)

const tileAnswer = computed(() => arranged.value.map((w) => w.german).join(' '))

const currentAnswer = computed(() =>
  freeTextMode.value ? freeInput.value.trim() : tileAnswer.value,
)

// ── tile interactions ─────────────────────────────────────────────────────────

function selectTile(word: Word) {
  if (submitted.value || llmChecking.value) return
  arranged.value.push(word)
}

function removeTile(word: Word, index: number) {
  if (submitted.value || llmChecking.value) return
  arranged.value.splice(index, 1)
}

// ── submit ────────────────────────────────────────────────────────────────────

async function submit() {
  if (submitted.value || llmChecking.value) return
  const answer = currentAnswer.value
  if (!answer) return

  const expectedAnswers = props.reverse
    ? [props.sentence.english]
    : [props.sentence.german, ...(props.sentence.alternatives ?? [])]

  const exactMatch = checkAnswer(answer, expectedAnswers)

  if (exactMatch || !freeTextMode.value) {
    isCorrect.value = exactMatch
    submitted.value = true
    emit('result', { exerciseId: props.sentence.id, correct: isCorrect.value, userAnswer: answer })
    return
  }

  // Free-text, no exact match → ask LLM
  llmChecking.value = true
  aiWasUsed.value = true
  try {
    const result = await checkAnswerWithLLM(
      props.reverse ? props.sentence.german : props.sentence.english,
      expectedAnswers[0],
      answer,
      props.reverse,
    )
    isCorrect.value = result.correct
    aiExplanation.value = result.explanation
  } catch {
    isCorrect.value = false
    aiExplanation.value = 'Could not verify with AI.'
  } finally {
    llmChecking.value = false
    submitted.value = true
    emit('result', { exerciseId: props.sentence.id, correct: isCorrect.value, userAnswer: answer })
  }
}

// ── hint ──────────────────────────────────────────────────────────────────────

function showHint() {
  const current = freeTextMode.value ? freeInput.value.trim().split(' ') : arranged.value.map((w) => w.german)
  const msg = hint.getNextHint(current)
  hintMessage.value = msg ?? `No more hints (${hint.hintsUsed.value}/${3} used)`
}

// ── reset ─────────────────────────────────────────────────────────────────────

function reset() {
  arranged.value = []
  freeInput.value = ''
  submitted.value = false
  isCorrect.value = false
  hintMessage.value = null
  llmChecking.value = false
  aiExplanation.value = null
  aiWasUsed.value = false
  hint.reset()
}

defineExpose({ reset })
</script>

<template>
  <div class="sentence-builder">
    <!-- Prompt + mode toggle -->
    <div class="prompt">
      <div class="prompt-header">
        <span class="prompt-label">{{ reverse ? 'Translate to English:' : 'Translate to German:' }}</span>
        <button class="btn-mode-toggle" :class="{ active: freeTextMode }" @click="toggleMode">
          {{ freeTextMode ? '🧩 Tiles' : '✏️ Type' }}
        </button>
      </div>
      <p class="prompt-text">{{ reverse ? sentence.german : sentence.english }}</p>
    </div>

    <!-- Tile mode -->
    <template v-if="!freeTextMode">
      <div class="drop-zone" :class="{ empty: arranged.length === 0 }">
        <span v-if="arranged.length === 0" class="drop-placeholder">
          Click words below to build your answer…
        </span>
        <TransitionGroup name="tile-move" tag="div" class="arranged-tiles">
          <WordTile
            v-for="(word, idx) in arranged"
            :key="`arranged-${word.id}-${idx}`"
            :word="word"
            :selected="true"
            :disabled="submitted"
            @click="removeTile(word, idx)"
          />
        </TransitionGroup>
      </div>

      <div class="tile-pool">
        <WordTile
          v-for="word in availableTiles"
          :key="`pool-${word.id}`"
          :word="word"
          :disabled="submitted"
          @click="selectTile(word)"
        />
      </div>
    </template>

    <!-- Free-text mode -->
    <template v-else>
      <div class="free-text-wrap">
        <input
          v-model="freeInput"
          type="text"
          class="free-text-input"
          :placeholder="reverse ? 'Type your English translation…' : 'Deine Antwort auf Deutsch…'"
          :disabled="submitted || llmChecking"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          @keyup.enter="submit"
        />
      </div>
    </template>

    <!-- Hint -->
    <div v-if="hintMessage" class="hint-message">
      💡 {{ hintMessage }}
    </div>

    <!-- LLM checking indicator -->
    <div v-if="llmChecking" class="llm-checking">
      <span class="llm-spinner" />
      Checking with AI…
    </div>

    <!-- Feedback -->
    <FeedbackBanner
      v-if="submitted"
      :correct="isCorrect"
      :correct-answer="reverse ? sentence.english : sentence.german"
      :user-answer="currentAnswer"
    />

    <!-- AI explanation -->
    <div v-if="submitted && aiWasUsed && aiExplanation" class="ai-note" :class="isCorrect ? 'ai-note--correct' : 'ai-note--incorrect'">
      <span class="ai-label">AI:</span> {{ aiExplanation }}
    </div>

    <!-- Controls -->
    <div class="controls">
      <button
        v-if="!submitted && !llmChecking"
        class="btn-hint"
        data-testid="hint-btn"
        :disabled="!hint.canHint.value"
        @click="showHint"
      >
        Hint ({{ 3 - hint.hintsUsed.value }} left)
      </button>
      <button
        v-if="!submitted"
        class="btn-submit"
        data-testid="submit-btn"
        :disabled="llmChecking || (freeTextMode ? !freeInput.trim() : arranged.length === 0)"
        @click="submit"
      >
        {{ llmChecking ? 'Checking…' : 'Submit' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.sentence-builder {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

/* ── Prompt ── */
.prompt {
  background: var(--color-primary-soft);
  border: 1px solid #c7d2fe;
  border-radius: 0;
  padding: 1.25rem;
}

.prompt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.4rem;
}

.prompt-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-primary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.prompt-text {
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

/* ── Mode toggle ── */
.btn-mode-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  border-radius: 0;
  border: 1.5px solid var(--color-primary);
  background: var(--color-surface);
  color: var(--color-primary);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  white-space: nowrap;
}

.btn-mode-toggle:hover,
.btn-mode-toggle.active {
  background: var(--color-primary);
  color: white;
}

/* ── Tile mode ── */
.drop-zone {
  min-height: 80px;
  background: var(--color-background);
  border: 2px dashed var(--color-border);
  border-radius: 0;
  padding: 0.75rem;
  transition: border-color 0.2s;
}

.drop-zone:not(.empty) {
  border-color: var(--color-primary);
  background: var(--color-background);
}

.drop-placeholder {
  color: #aaa;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 56px;
}

.arranged-tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tile-pool {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  min-height: 60px;
  padding: 0.5rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
}

/* ── Free-text mode ── */
.free-text-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.free-text-input {
  width: 100%;
  padding: 0.85rem 1rem;
  font-size: 1.05rem;
  border: 2px solid var(--color-border);
  border-radius: 0;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
  font-family: inherit;
}

.free-text-input:focus {
  border-color: var(--color-primary);
}

.free-text-input:disabled {
  background: var(--color-background);
  color: var(--ink-faint);
}

/* ── Hint ── */
.hint-message {
  background: #fefce8;
  border: 1px solid #fde68a;
  border-radius: 0;
  padding: 0.75rem 1rem;
  font-size: 0.9rem;
  color: #92400e;
}

/* ── LLM checking ── */
.llm-checking {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.9rem;
  color: var(--color-primary);
  font-weight: 500;
}

.llm-spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid #c7d2fe;
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ── AI note ── */
.ai-note {
  font-size: 0.85rem;
  padding: 0.6rem 0.9rem;
  border-radius: 0;
  line-height: 1.5;
}

.ai-note--correct {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.ai-note--incorrect {
  background: #fff7ed;
  border: 1px solid #fed7aa;
  color: #92400e;
}

.ai-label {
  font-weight: 700;
  margin-right: 0.2rem;
}

/* ── Controls ── */
.controls {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}

.btn-submit,
.btn-hint {
  padding: 0.65rem 1.5rem;
  border-radius: 0;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-submit {
  background: var(--color-action);
  color: white;
  border: none;
}

.btn-submit:hover:not(:disabled) {
  background: var(--color-action-hover);
}

.btn-submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-hint {
  background: var(--color-surface);
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
}

.btn-hint:hover:not(:disabled) {
  background: var(--color-primary-soft);
}

.btn-hint:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.tile-move-enter-active,
.tile-move-leave-active {
  transition: all 0.2s ease;
}

.tile-move-enter-from,
.tile-move-leave-to {
  opacity: 0;
  transform: scale(0.8);
}

@media (max-width: 480px) {
  .drop-zone {
    min-height: 60px;
    padding: 0.5rem;
  }

  .arranged-tiles,
  .tile-pool {
    gap: 0.35rem;
  }

  .tile-pool {
    padding: 0.35rem;
  }

  .controls {
    flex-direction: column;
  }

  .btn-submit,
  .btn-hint {
    width: 100%;
    text-align: center;
  }

  .free-text-input {
    font-size: 16px;
  }
}
</style>
