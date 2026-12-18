<script setup lang="ts">
import { ref } from 'vue'
import { extractFromUrl, extractFromText, type ExtractTextResult } from '@/services/extractor'
import { useExerciseStore } from '@/stores/exercise'
import { usePhraseStore } from '@/stores/phrases'
import type { Sentence, ColloquialPhrase } from '@/types'

const exerciseStore = useExerciseStore()
const phraseStore = usePhraseStore()

const activeTab = ref<'text' | 'url'>('text')
const textInput = ref('')
const urlInput = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const results = ref<ExtractTextResult | null>(null)
const addedItems = ref<Set<string>>(new Set())

async function runExtract() {
  error.value = null
  results.value = null
  loading.value = true
  try {
    if (activeTab.value === 'url') {
      if (!urlInput.value.trim()) return
      const content = await extractFromUrl(urlInput.value.trim())
      results.value = await extractFromText(content.content)
    } else {
      if (!textInput.value.trim()) return
      results.value = await extractFromText(textInput.value.trim())
    }
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : 'Extraction failed'
  } finally {
    loading.value = false
  }
}

function addSentence(s: ExtractTextResult['sentences'][0], idx: number) {
  const key = `sentence-${idx}`
  if (addedItems.value.has(key)) return
  const sentence: Sentence = {
    id: `extracted-s-${Date.now()}-${idx}`,
    english: s.english,
    german: s.german,
    words: [],
    distractors: [],
    category: 'extracted',
    difficulty: 2,
    grammarFocus: s.grammarFocus,
    source: 'extracted',
  }
  exerciseStore.addSentence(sentence)
  addedItems.value.add(key)
}

function addPhrase(p: ExtractTextResult['phrases'][0], idx: number) {
  const key = `phrase-${idx}`
  if (addedItems.value.has(key)) return
  const validCategories = ['greetings', 'reactions', 'opinions', 'slang', 'idioms', 'filler-words']
  const phrase: ColloquialPhrase = {
    id: `extracted-p-${Date.now()}-${idx}`,
    german: p.german,
    literalTranslation: p.literalTranslation,
    meaning: p.meaning,
    usageContext: p.usageContext,
    exampleSentence: p.german,
    exampleTranslation: p.meaning,
    category: validCategories.includes(p.category) ? (p.category as ColloquialPhrase['category']) : 'reactions',
    source: 'extracted',
  }
  phraseStore.addPhrase(phrase)
  addedItems.value.add(key)
}

function addAllSentences() {
  results.value?.sentences.forEach((s, i) => addSentence(s, i))
}

function addAllPhrases() {
  results.value?.phrases.forEach((p, i) => addPhrase(p, i))
}
</script>

<template>
  <div class="import-view">
    <header class="import-header">
      <h1>Import Content</h1>
      <p class="subtitle">Extract German vocabulary and sentences from text or web pages</p>
    </header>

    <div class="tabs">
      <button
        class="tab"
        :class="{ active: activeTab === 'text' }"
        @click="activeTab = 'text'"
      >Paste Text</button>
      <button
        class="tab"
        :class="{ active: activeTab === 'url' }"
        @click="activeTab = 'url'"
      >URL</button>
    </div>

    <div class="input-section">
      <textarea
        v-if="activeTab === 'text'"
        v-model="textInput"
        class="text-input"
        placeholder="Paste German text here to extract vocabulary, sentences, and phrases..."
        rows="8"
      />
      <input
        v-else
        v-model="urlInput"
        type="url"
        class="url-input"
        placeholder="https://example.com/german-article"
      />
    </div>

    <button
      class="btn-extract"
      :disabled="loading"
      @click="runExtract"
    >
      {{ loading ? 'Extracting...' : 'Extract' }}
    </button>

    <div v-if="error" class="error-banner">{{ error }}</div>

    <div v-if="results" class="results">
      <section v-if="results.sentences.length > 0" class="result-section">
        <div class="section-header">
          <h2>Sentences ({{ results.sentences.length }})</h2>
          <button class="btn-add-all" @click="addAllSentences">Add All</button>
        </div>
        <div v-for="(s, i) in results.sentences" :key="i" class="result-item">
          <div class="result-content">
            <p class="result-german">{{ s.german }}</p>
            <p class="result-english">{{ s.english }}</p>
            <span v-if="s.grammarFocus" class="grammar-tag">{{ s.grammarFocus }}</span>
          </div>
          <button
            class="btn-add"
            :class="{ added: addedItems.has(`sentence-${i}`) }"
            @click="addSentence(s, i)"
          >{{ addedItems.has(`sentence-${i}`) ? '✓' : '+' }}</button>
        </div>
      </section>

      <section v-if="results.phrases.length > 0" class="result-section">
        <div class="section-header">
          <h2>Phrases ({{ results.phrases.length }})</h2>
          <button class="btn-add-all" @click="addAllPhrases">Add All</button>
        </div>
        <div v-for="(p, i) in results.phrases" :key="i" class="result-item">
          <div class="result-content">
            <p class="result-german">{{ p.german }}</p>
            <p class="result-english">{{ p.meaning }}</p>
          </div>
          <button
            class="btn-add"
            :class="{ added: addedItems.has(`phrase-${i}`) }"
            @click="addPhrase(p, i)"
          >{{ addedItems.has(`phrase-${i}`) ? '✓' : '+' }}</button>
        </div>
      </section>

      <div v-if="results.sentences.length === 0 && results.phrases.length === 0" class="no-results">
        <p>No extractable German content found. Try a different text.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.import-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.import-header h1 {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
  margin: 0 0 0.25rem;
}

.subtitle {
  color: var(--color-text-muted);
  font-size: 0.95rem;
  margin: 0;
}

.tabs {
  display: flex;
  gap: 0;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  overflow: hidden;
  width: fit-content;
  flex-shrink: 0;
}

.tab {
  padding: 0.5rem 1.25rem;
  background: var(--color-surface);
  border: none;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  color: var(--color-text-muted);
  transition: all 0.15s;
  font-family: inherit;
}

.tab:not(:last-child) {
  border-right: 1.5px solid var(--color-border);
}

.tab.active {
  background: var(--color-primary);
  color: #fff;
}

.text-input,
.url-input {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  font-size: 0.95rem;
  font-family: inherit;
  outline: none;
  resize: vertical;
  box-sizing: border-box;
  transition: border-color 0.15s;
}

.text-input:focus,
.url-input:focus {
  border-color: var(--color-primary);
}

.btn-extract {
  padding: 0.7rem 2rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  align-self: flex-start;
  transition: background 0.15s;
}

.btn-extract:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-banner {
  background: #fee2e2;
  border: 1px solid #f87171;
  border-radius: 0;
  padding: 0.75rem 1rem;
  color: #991b1b;
  font-size: 0.9rem;
}

.results {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.result-section {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1.25rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-header h2 {
  font-size: 1rem;
  font-weight: 700;
  margin: 0;
}

.btn-add-all {
  padding: 0.35rem 0.8rem;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border: none;
  border-radius: 0;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0;
  border-top: 1px solid #f0f0f0;
}

.result-content {
  flex: 1;
}

.result-german {
  font-weight: 600;
  color: var(--color-ink);
  margin: 0 0 0.2rem;
  font-size: 0.95rem;
}

.result-english {
  color: var(--color-text-muted);
  font-size: 0.85rem;
  margin: 0;
}

.grammar-tag {
  display: inline-block;
  font-size: 0.75rem;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-radius: 0;
  padding: 0.1rem 0.4rem;
  margin-top: 0.2rem;
}

.btn-add {
  width: 32px;
  height: 32px;
  border: 2px solid var(--color-primary);
  border-radius: 0;
  background: var(--color-surface);
  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;
}

.btn-add.added {
  background: #22c55e;
  border-color: #22c55e;
  color: #fff;
}

.no-results {
  text-align: center;
  color: var(--ink-faint);
  padding: 2rem;
}

@media (max-width: 480px) {
  .import-view {
    gap: 1rem;
  }

  .tabs {
    width: 100%;
  }

  .tab {
    flex: 1;
    text-align: center;
  }

  .btn-extract {
    width: 100%;
    text-align: center;
  }

  .result-section {
    padding: var(--card-padding);
  }

  .btn-add {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }
}
</style>
