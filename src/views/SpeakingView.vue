<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSpeakingStore } from '@/stores/speaking'
import { useSettingsStore } from '@/stores/settings'
import { apiPronounce } from '@/services/api'
import { scoreAttempt } from '@/services/pronunciation'
import { pronunciationTip } from '@/services/llm'
import SpeakingCard from '@/components/speaking/SpeakingCard.vue'
import PronunciationFeedback from '@/components/speaking/PronunciationFeedback.vue'
import SpeakingResults from '@/components/speaking/SpeakingResults.vue'
import sentencesData from '@/data/sentences.json'
import phrasesData from '@/data/phrases.json'
import type { Sentence, ColloquialPhrase, PronunciationResult } from '@/types'

const router = useRouter()
const store = useSpeakingStore()
const settings = useSettingsStore()

const sentences = sentencesData as Sentence[]
const phrases = phrasesData as ColloquialPhrase[]

const mode = ref<'shadowing' | 'recall'>('shadowing')
const processing = ref(false)
const errorMsg = ref('')
const result = ref<PronunciationResult | null>(null)
const tip = ref('')

const hasContent = computed(() => sentences.length > 0 || phrases.length > 0)
const currentItem = computed(() => store.currentItem)
const total = computed(() => store.session?.items.length ?? 0)
const position = computed(() => (store.session?.currentIndex ?? 0) + 1)
const isLast = computed(() => position.value >= total.value)

function begin() {
  result.value = null
  errorMsg.value = ''
  store.startSession(sentences, phrases)
}

onMounted(() => {
  if (!store.session || store.isComplete) begin()
})

async function handleRecord(blob: Blob) {
  const item = currentItem.value
  if (!item) return
  processing.value = true
  errorMsg.value = ''
  try {
    const response = await apiPronounce(blob, 'de')
    const scored = scoreAttempt(item.german, response)
    result.value = { ...scored, itemId: item.id, attemptedAt: new Date().toISOString() }
    maybeFetchTip(result.value)
  } catch {
    errorMsg.value = 'Could not score that recording. Please try again.'
  } finally {
    processing.value = false
  }
}

// Fetch the coaching tip in the background so feedback shows immediately.
async function maybeFetchTip(r: PronunciationResult) {
  if (!settings.pronunciationTipsEnabled || r.troubleWords.length === 0) return
  try {
    const text = await pronunciationTip(r.target, r.transcript, r.troubleWords)
    // Ignore if the learner already moved on.
    if (result.value === r) tip.value = text
  } catch {
    // tip is optional — silently skip on failure
  }
}

function retry() {
  result.value = null
  tip.value = ''
  errorMsg.value = ''
}

function next() {
  if (result.value) store.recordResult(result.value)
  result.value = null
  tip.value = ''
  store.next()
}

function goHome() {
  store.abandonSession()
  router.push('/')
}
</script>

<template>
  <div class="speaking-view">
    <div v-if="!hasContent" class="empty">
      <p>There's nothing to practice yet.</p>
      <button class="btn-primary" @click="router.push('/')">Go Home</button>
    </div>

    <SpeakingResults
      v-else-if="store.isComplete && store.session"
      :results="store.session.results"
      @again="begin"
      @home="goHome"
    />

    <template v-else-if="currentItem">
      <header class="speaking-header">
        <span class="progress">{{ position }} / {{ total }}</span>
        <div class="mode-toggle">
          <button :class="{ active: mode === 'shadowing' }" @click="mode = 'shadowing'">Shadowing</button>
          <button :class="{ active: mode === 'recall' }" @click="mode = 'recall'">Recall</button>
        </div>
      </header>

      <p v-if="errorMsg" class="error-banner" role="alert">{{ errorMsg }}</p>

      <SpeakingCard
        v-if="!result"
        :key="currentItem.id"
        :item="currentItem"
        :mode="mode"
        :busy="processing"
        @record="handleRecord"
        @error="errorMsg = $event"
      />

      <PronunciationFeedback
        v-else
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
.speaking-view {
  max-width: 700px;
  width: 100%;
  margin: 0 auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  overflow-y: auto;
  min-height: 0;
}

.empty {
  text-align: center;
  padding: 3rem;
}

.speaking-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.progress {
  font-weight: 600;
  color: #888;
}

.mode-toggle {
  display: flex;
  border: 1px solid var(--color-border);
}

.mode-toggle button {
  padding: 0.4rem 0.9rem;
  background: white;
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
}

.mode-toggle button.active {
  background: var(--color-primary);
  color: white;
}

.error-banner {
  background: #fee2e2;
  color: #991b1b;
  padding: 0.6rem 0.8rem;
  border: 1px solid #f87171;
}

.btn-primary {
  padding: 0.75rem 2rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--color-action);
  color: white;
  border: none;
}
</style>
