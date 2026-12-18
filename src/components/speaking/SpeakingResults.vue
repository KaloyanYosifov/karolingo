<script setup lang="ts">
import { computed } from 'vue'
import type { PronunciationResult } from '@/types'

const props = defineProps<{ results: PronunciationResult[] }>()

defineEmits<{ again: []; home: [] }>()

const averageScore = computed(() => {
  if (props.results.length === 0) return 0
  return Math.round(props.results.reduce((sum, r) => sum + r.overall, 0) / props.results.length)
})

// Worst-scoring items are the ones worth repeating.
const revisit = computed(() =>
  [...props.results].sort((a, b) => a.overall - b.overall).filter((r) => r.overall < 70).slice(0, 5),
)

const troubleWords = computed(() => {
  const seen = new Set<string>()
  for (const r of props.results) for (const w of r.troubleWords) seen.add(w)
  return [...seen].slice(0, 12)
})
</script>

<template>
  <div class="speaking-results">
    <header class="results-header">
      <div class="score-circle" :class="averageScore >= 70 ? 'good' : 'needs-work'">
        <span class="score-number">{{ averageScore }}</span>
        <span class="score-label">Avg score</span>
      </div>
      <div class="count">
        <span class="count-value">{{ results.length }}</span>
        <span class="count-label">Lines practiced</span>
      </div>
    </header>

    <section v-if="troubleWords.length" class="trouble">
      <h2>Words to work on</h2>
      <ul class="word-chips">
        <li v-for="w in troubleWords" :key="w" class="chip">{{ w }}</li>
      </ul>
    </section>

    <section v-if="revisit.length" class="revisit">
      <h2>Revisit these lines</h2>
      <ul class="revisit-list">
        <li v-for="r in revisit" :key="r.itemId" class="revisit-item">
          <span class="revisit-target">{{ r.target }}</span>
          <span class="revisit-score">{{ r.overall }}</span>
        </li>
      </ul>
    </section>

    <p v-else class="perfect">🎉 Strong session — every line came through clearly!</p>

    <div class="actions">
      <button class="btn-secondary" @click="$emit('again')">Practice again</button>
      <button class="btn-primary" @click="$emit('home')">Done</button>
    </div>
  </div>
</template>

<style scoped>
.speaking-results {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.results-header {
  display: flex;
  align-items: center;
  gap: 2rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: 2rem;
}

.score-circle {
  width: 110px;
  height: 110px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.score-circle.good {
  background: #d1fae5;
  border: 4px solid #34d399;
}

.score-circle.needs-work {
  background: #fef3c7;
  border: 4px solid #fbbf24;
}

.score-number {
  font-size: 2rem;
  font-weight: 700;
  color: var(--color-ink);
}

.score-label {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.count {
  display: flex;
  flex-direction: column;
}

.count-value {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--color-primary);
}

.count-label {
  font-size: 0.8rem;
  color: var(--ink-faint);
}

h2 {
  font-size: 1.1rem;
  font-weight: 600;
  margin-bottom: 0.75rem;
}

.word-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  background: #fef3c7;
  color: #92400e;
  padding: 0.3rem 0.7rem;
  font-size: 0.9rem;
}

.revisit-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.revisit-item {
  display: flex;
  justify-content: space-between;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: 0.75rem 1rem;
}

.revisit-score {
  font-weight: 700;
  color: #b45309;
}

.perfect {
  text-align: center;
  font-size: 1.2rem;
  padding: 1.5rem;
  background: #d1fae5;
}

.actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.btn-primary,
.btn-secondary {
  padding: 0.75rem 2rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background: var(--color-action);
  color: white;
  border: none;
}

.btn-primary:hover {
  background: var(--color-action-hover);
}

.btn-secondary {
  background: var(--color-surface);
  color: var(--color-primary);
  border: 2px solid var(--color-primary);
}

.btn-secondary:hover {
  background: var(--color-primary-soft);
}
</style>
