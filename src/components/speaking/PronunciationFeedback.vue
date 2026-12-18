<script setup lang="ts">
import { computed } from 'vue'
import type { PronunciationResult } from '@/types'

const props = defineProps<{
  result: PronunciationResult
  /** Optional coaching tip (US3); shown when provided. */
  tip?: string
  isLast?: boolean
}>()

defineEmits<{ retry: []; next: [] }>()

const overallPct = computed(() => props.result.overall)
const intelligibilityPct = computed(() => Math.round(props.result.intelligibility * 100))
const clarityPct = computed(() => Math.round(props.result.clarity * 100))
</script>

<template>
  <div class="feedback">
    <div class="score-row">
      <div class="score-circle" :class="overallPct >= 70 ? 'good' : 'needs-work'">
        <span class="score-number">{{ overallPct }}</span>
        <span class="score-label">Score</span>
      </div>
      <div class="sub-scores">
        <div class="sub">
          <span class="sub-value">{{ intelligibilityPct }}%</span>
          <span class="sub-label">Understood</span>
        </div>
        <div class="sub">
          <span class="sub-value">{{ clarityPct }}%</span>
          <span class="sub-label">Clarity</span>
        </div>
      </div>
    </div>

    <p class="words-label">Your reading</p>
    <p class="per-word">
      <span
        v-for="(w, i) in result.perWord"
        :key="i"
        class="word"
        :class="w.status"
        :title="w.status === 'variant' ? `accepted synonym — you said: ${w.spoken}` : w.spoken ? `heard: ${w.spoken}` : undefined"
      >{{ w.target }}</span>
    </p>

    <p class="transcript"><span class="transcript-label">Heard:</span> {{ result.transcript || '—' }}</p>

    <p v-if="tip" class="tip">💡 {{ tip }}</p>

    <p class="disclaimer">
      This score reflects whether a German speech model understood you clearly — it's a guide to
      intelligibility, not a formal accent grade.
    </p>

    <div class="actions">
      <button class="btn-secondary" @click="$emit('retry')">Try again</button>
      <button class="btn-primary" @click="$emit('next')">{{ isLast ? 'Finish' : 'Next' }}</button>
    </div>
  </div>
</template>

<style scoped>
.feedback {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.score-row {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.score-circle {
  width: 90px;
  height: 90px;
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
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
}

.score-label {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.sub-scores {
  display: flex;
  gap: 1.5rem;
}

.sub {
  display: flex;
  flex-direction: column;
}

.sub-value {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--color-primary);
}

.sub-label {
  font-size: 0.75rem;
  color: var(--ink-faint);
}

.words-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
}

.per-word {
  font-size: 1.3rem;
  line-height: 1.8;
}

.word {
  padding: 0.1rem 0.3rem;
  margin-right: 0.2rem;
  border-radius: 3px;
}

.word.good {
  background: #d1fae5;
  color: #065f46;
}

.word.shaky {
  background: #fef3c7;
  color: #92400e;
}

.word.variant {
  background: #dbeafe;
  color: #1e40af;
  text-decoration: underline dotted;
}

.word.wrong {
  background: #fee2e2;
  color: #991b1b;
  text-decoration: underline wavy;
}

.word.missed {
  background: #f3f4f6;
  color: #9ca3af;
  text-decoration: line-through;
}

.transcript {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.transcript-label {
  color: var(--ink-faint);
}

.tip {
  font-size: 0.9rem;
  background: var(--color-primary-soft);
  padding: 0.6rem 0.8rem;
}

.disclaimer {
  font-size: 0.75rem;
  color: var(--ink-faint);
  font-style: italic;
}

.actions {
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.btn-primary,
.btn-secondary {
  padding: 0.6rem 1.5rem;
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
