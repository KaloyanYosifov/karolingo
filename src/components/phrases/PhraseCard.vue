<script setup lang="ts">
import { ref } from 'vue'
import type { ColloquialPhrase } from '@/types'

const props = defineProps<{ phrase: ColloquialPhrase; bookmarked?: boolean }>()
const emit = defineEmits<{ bookmark: [phraseId: string] }>()

const expanded = ref(false)

function toggle() {
  expanded.value = !expanded.value
}

function onBookmark(e: Event) {
  e.stopPropagation()
  emit('bookmark', props.phrase.id)
}
</script>

<template>
  <div class="phrase-card" :class="{ expanded }" @click="toggle">
    <div class="phrase-header">
      <div class="phrase-main">
        <span class="phrase-german">{{ phrase.german }}</span>
        <span class="phrase-category">{{ phrase.category }}</span>
      </div>
      <button
        class="bookmark-btn"
        :class="{ active: bookmarked }"
        data-testid="bookmark-btn"
        @click="onBookmark"
      >{{ bookmarked ? '★' : '☆' }}</button>
    </div>

    <div v-if="expanded" class="phrase-details">
      <div class="detail-row">
        <span class="detail-label">Literal:</span>
        <span>{{ phrase.literalTranslation }}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Meaning:</span>
        <span>{{ phrase.meaning }}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Usage:</span>
        <span>{{ phrase.usageContext }}</span>
      </div>
      <div class="phrase-example">
        <p class="example-german">{{ phrase.exampleSentence }}</p>
        <p class="example-english">{{ phrase.exampleTranslation }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.phrase-card {
  background: var(--color-surface);
  border: 2px solid var(--ink);
  border-radius: 0;
  padding: 1rem 1.25rem;
  cursor: pointer;
  transition: box-shadow 0.15s, border-color 0.15s;
  user-select: none;
}

.phrase-card:hover {
  border-color: var(--color-primary);
  box-shadow: 0 2px 8px rgba(20, 82, 204, 0.1);
}

.phrase-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.phrase-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
}

.phrase-german {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-ink);
}

.phrase-category {
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-radius: 0;
  padding: 0.15rem 0.6rem;
  text-transform: capitalize;
}

.bookmark-btn {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  color: #bbb;
  padding: 0.25rem;
  transition: color 0.15s;
  line-height: 1;
}

.bookmark-btn.active {
  color: #f59e0b;
}

.bookmark-btn:hover {
  color: #f59e0b;
}

.phrase-details {
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid #f0f0f0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.detail-row {
  display: flex;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: #444;
}

.detail-label {
  font-weight: 600;
  color: var(--ink-faint);
  min-width: 60px;
}

.phrase-example {
  margin-top: 0.5rem;
  background: var(--color-background);
  border-radius: 0;
  padding: 0.75rem;
}

.example-german {
  font-weight: 500;
  color: var(--color-ink);
  margin: 0 0 0.25rem;
}

.example-english {
  color: var(--color-text-muted);
  font-style: italic;
  margin: 0;
  font-size: 0.9rem;
}

@media (max-width: 480px) {
  .phrase-header {
    flex-wrap: wrap;
  }

  .phrase-main {
    flex-wrap: wrap;
  }

  .bookmark-btn {
    min-width: 44px;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .phrase-example {
    padding: 0.5rem;
  }
}
</style>
