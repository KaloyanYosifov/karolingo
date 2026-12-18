<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { usePhraseStore } from '@/stores/phrases'
import CategoryList from '@/components/phrases/CategoryList.vue'
import PhraseCard from '@/components/phrases/PhraseCard.vue'
import phrasesData from '@/data/phrases.json'
import type { ColloquialPhrase } from '@/types'

const phraseStore = usePhraseStore()

const selectedCategory = ref('all')
const searchQuery = ref('')
const showBookmarkedOnly = ref(false)

onMounted(() => {
  if (phraseStore.phrases.length === 0) {
    phraseStore.loadPhrases(phrasesData as ColloquialPhrase[])
  }
})

const filteredPhrases = computed(() => {
  let result = phraseStore.filterByCategory(selectedCategory.value)

  if (showBookmarkedOnly.value) {
    result = result.filter((p) => phraseStore.bookmarks.has(p.id))
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(
      (p) =>
        p.german.toLowerCase().includes(q) ||
        p.meaning.toLowerCase().includes(q) ||
        p.exampleSentence.toLowerCase().includes(q),
    )
  }

  return result
})
</script>

<template>
  <div class="phrases-view">
    <header class="phrases-header">
      <h1>Colloquial Phrases</h1>
      <p class="subtitle">Browse and learn everyday German expressions</p>
    </header>

    <div class="filters">
      <div class="search-wrap">
        <input
          v-model="searchQuery"
          class="search-input"
          type="text"
          placeholder="Search phrases..."
        />
      </div>
      <button
        class="bookmark-filter"
        :class="{ active: showBookmarkedOnly }"
        @click="showBookmarkedOnly = !showBookmarkedOnly"
      >
        ★ Bookmarked
      </button>
    </div>

    <CategoryList v-model="selectedCategory" />

    <div v-if="filteredPhrases.length === 0" class="empty-state">
      <p>No phrases found. Try a different category or search term.</p>
    </div>

    <div v-else class="phrases-grid">
      <PhraseCard
        v-for="phrase in filteredPhrases"
        :key="phrase.id"
        :phrase="phrase"
        :bookmarked="phraseStore.bookmarks.has(phrase.id)"
        @bookmark="phraseStore.bookmarkPhrase($event)"
      />
    </div>
  </div>
</template>

<style scoped>
.phrases-view {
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

.phrases-header h1 {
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

.filters {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.search-wrap {
  flex: 1;
}

.search-input {
  width: 100%;
  padding: 0.55rem 1rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  font-size: 0.95rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
}

.search-input:focus {
  border-color: var(--color-primary);
}

.bookmark-filter {
  padding: 0.5rem 1rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  color: var(--color-text-muted);
  white-space: nowrap;
  transition: all 0.15s;
  font-family: inherit;
}

.bookmark-filter.active {
  background: #fef3c7;
  border-color: #f59e0b;
  color: #92400e;
}

.phrases-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.empty-state {
  text-align: center;
  color: var(--ink-faint);
  padding: 3rem 2rem;
}

@media (max-width: 480px) {
  .phrases-view {
    gap: 1rem;
  }

  .filters {
    flex-direction: column;
  }

  .bookmark-filter {
    align-self: flex-start;
  }
}
</style>
