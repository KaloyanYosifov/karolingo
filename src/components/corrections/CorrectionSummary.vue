<script setup lang="ts">
import { computed } from 'vue'
import { useCorrections } from '@/composables/useCorrections'
import type { CorrectionCategory } from '@/types'

const emit = defineEmits<{ close: [] }>()
const corrections = useCorrections()

const grouped = computed(() => corrections.getErrorsByCategory())

const CATEGORIES: { key: CorrectionCategory; label: string }[] = [
  { key: 'grammar', label: 'Grammar' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'word-order', label: 'Word Order' },
  { key: 'spelling', label: 'Spelling' },
]

const hasAnyErrors = computed(() =>
  CATEGORIES.some((c) => (grouped.value[c.key]?.length ?? 0) > 0),
)
</script>

<template>
  <div class="correction-summary">
    <div class="summary-header">
      <h3 class="summary-title">Correction Summary</h3>
      <button class="close-btn" @click="emit('close')">✕</button>
    </div>

    <div v-if="!hasAnyErrors" class="empty-state">
      No errors recorded yet in this session.
    </div>

    <template v-else>
      <div
        v-for="cat in CATEGORIES"
        :key="cat.key"
        v-show="grouped[cat.key].length > 0"
        class="category-section"
      >
        <div class="category-header">
          <span class="category-name">{{ cat.label }}</span>
          <span class="category-count">{{ grouped[cat.key].length }}</span>
        </div>
        <ul class="error-list">
          <li
            v-for="(entry, idx) in grouped[cat.key].slice(0, 5)"
            :key="idx"
            class="error-entry"
          >
            <span class="entry-wrong">{{ entry.error.original }}</span>
            <span class="entry-arrow">→</span>
            <span class="entry-correct">{{ entry.error.corrected }}</span>
          </li>
          <li v-if="grouped[cat.key].length > 5" class="more-hint">
            +{{ grouped[cat.key].length - 5 }} more
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<style scoped>
.correction-summary {
  font-size: 0.9rem;
}

.summary-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.summary-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.close-btn {
  background: none;
  border: none;
  font-size: 0.9rem;
  color: var(--ink-faint);
  cursor: pointer;
  padding: 0.2rem;
}

.close-btn:hover {
  color: var(--color-text);
}

.empty-state {
  text-align: center;
  color: var(--ink-faint);
  padding: 1rem 0;
}

.category-section {
  margin-bottom: 0.75rem;
}

.category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.3rem;
}

.category-name {
  font-weight: 600;
  color: var(--color-primary);
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.category-count {
  background: #e8ecff;
  color: var(--color-primary);
  border-radius: 0;
  padding: 0.1rem 0.4rem;
  font-size: 0.78rem;
  font-weight: 700;
}

.error-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.error-entry {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.4rem;
  background: var(--color-surface);
  border-radius: 0;
  border: 1px solid var(--color-border);
}

.entry-wrong {
  color: #dc2626;
  text-decoration: line-through;
  font-size: 0.85rem;
}

.entry-arrow {
  color: #aaa;
}

.entry-correct {
  color: #059669;
  font-weight: 600;
  font-size: 0.85rem;
}

.more-hint {
  color: #aaa;
  font-size: 0.8rem;
  padding: 0.1rem 0.4rem;
}

@media (max-width: 480px) {
  .error-entry {
    flex-wrap: wrap;
  }
}
</style>
