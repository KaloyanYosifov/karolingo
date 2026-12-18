<script setup lang="ts">
import type { CorrectionError } from '@/types'

defineProps<{ error: CorrectionError }>()
const emit = defineEmits<{
  'apply-one': []
  'ask-why': []
}>()
</script>

<template>
  <div class="correction-tooltip">
    <div class="tooltip-row">
      <span class="tooltip-label">Wrong:</span>
      <span class="tooltip-original">{{ error.original }}</span>
    </div>
    <div class="tooltip-row">
      <span class="tooltip-label">Correct:</span>
      <span class="tooltip-corrected">{{ error.corrected }}</span>
    </div>
    <div class="tooltip-explanation">{{ error.explanation }}</div>
    <div class="tooltip-footer">
      <span class="category-badge">{{ error.category }}</span>
      <div class="tooltip-actions">
        <button class="ask-why-btn" @click.stop="emit('ask-why')">Why?</button>
        <button class="apply-btn" @click.stop="emit('apply-one')">Apply</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.correction-tooltip {
  background: var(--color-ink);
  color: #f0f0f0;
  border-radius: 0;
  padding: 0.75rem;
  min-width: 200px;
  max-width: 280px;
  font-size: 0.85rem;
  line-height: 1.4;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  z-index: 100;
}

.tooltip-row {
  display: flex;
  gap: 0.4rem;
  margin-bottom: 0.25rem;
}

.tooltip-label {
  color: var(--ink-faint);
  flex-shrink: 0;
}

.tooltip-original {
  color: #f87171;
  text-decoration: line-through;
}

.tooltip-corrected {
  color: #34d399;
  font-weight: 600;
}

.tooltip-explanation {
  color: #d0d0d0;
  font-size: 0.8rem;
  margin: 0.4rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 0.4rem;
}

.tooltip-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.5rem;
}

.category-badge {
  background: rgba(20, 82, 204, 0.3);
  color: #a5b4fc;
  border-radius: 0;
  padding: 0.1rem 0.4rem;
  font-size: 0.75rem;
  text-transform: capitalize;
}

.tooltip-actions {
  display: flex;
  gap: 0.4rem;
}

.ask-why-btn,
.apply-btn {
  border: none;
  border-radius: 0;
  padding: 0.2rem 0.5rem;
  font-size: 0.78rem;
  cursor: pointer;
  font-weight: 600;
}

.ask-why-btn {
  background: rgba(255, 255, 255, 0.1);
  color: #f0f0f0;
}

.ask-why-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.apply-btn {
  background: var(--color-action);
  color: white;
}

.apply-btn:hover {
  background: var(--color-action-hover);
}

@media (max-width: 480px) {
  .ask-why-btn,
  .apply-btn {
    padding: 0.35rem 0.65rem;
    font-size: 0.82rem;
    min-height: 44px;
  }
}
</style>
