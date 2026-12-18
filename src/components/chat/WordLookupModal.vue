<script setup lang="ts">
import type { DictMeaning } from '@/services/dictionary'

defineProps<{
  term: string
  mode: 'dictionary' | 'ai'
  content: string
  loading: boolean
  added: boolean
  meanings: DictMeaning[]
  sourceUrl: string
  dictLoading: boolean
}>()
const emit = defineEmits<{ close: []; 'add-to-deck': [] }>()
</script>

<template>
  <Teleport to="body">
    <div class="lookup-backdrop" @click="emit('close')">
      <div class="lookup-modal" @click.stop>
        <div class="lookup-header">
          <span class="lookup-badge">
            {{ mode === 'dictionary' ? '📖 Dictionary' : '🤖 Ask AI' }}
          </span>
          <button class="lookup-close" @click="emit('close')" aria-label="Close">✕</button>
        </div>

        <div class="lookup-term">{{ term }}</div>

        <!-- dict.cc translations (dictionary mode only) -->
        <div v-if="mode === 'dictionary'" class="lookup-section">
          <div v-if="dictLoading && !meanings.length" class="lookup-loading">
            Looking up dict.cc…
          </div>
          <template v-else-if="meanings.length">
            <div class="meanings-head">
              <span>German</span>
              <span>English</span>
            </div>
            <ul class="meanings">
              <li v-for="(m, i) in meanings" :key="i" class="meaning">
                <span class="m-de">{{ m.german }}</span>
                <span class="m-en">{{ m.english }}</span>
              </li>
            </ul>
          </template>
          <div v-else class="lookup-empty">No dict.cc entry found.</div>

          <a v-if="sourceUrl" class="dict-link" :href="sourceUrl" target="_blank" rel="noopener">
            View on dict.cc ↗
          </a>
        </div>

        <!-- AI note (dictionary) / full explanation (ask-ai) -->
        <div v-if="mode === 'ai' || loading || content" class="lookup-section">
          <div v-if="mode === 'dictionary'" class="section-label">Notes</div>
          <div class="lookup-body">
            <span v-if="loading && !content" class="lookup-loading">
              {{ mode === 'dictionary' ? 'Generating notes…' : 'Looking up…' }}
            </span>
            <template v-else>{{ content
              }}<span v-if="loading" class="lookup-cursor">|</span></template>
          </div>
        </div>

        <div class="lookup-footer">
          <button
            class="add-deck-btn"
            :class="{ added }"
            :disabled="loading || dictLoading || added || (!content.trim() && !meanings.length)"
            @click="emit('add-to-deck')"
          >
            {{ added ? '✓ Added to deck' : '➕ Add to deck' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.lookup-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.lookup-modal {
  background: var(--color-ink);
  color: #f0f0f0;
  border-radius: 0;
  padding: 1rem 1.1rem;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
  animation: lookupPop 0.16s ease;
}

@keyframes lookupPop {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.lookup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.lookup-badge {
  background: rgba(20, 82, 204, 0.3);
  color: #a5b4fc;
  border-radius: 0;
  padding: 0.15rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.lookup-close {
  background: transparent;
  border: none;
  color: var(--ink-faint);
  font-size: 1rem;
  cursor: pointer;
  line-height: 1;
}

.lookup-close:hover {
  color: #f0f0f0;
}

.lookup-term {
  font-size: 1.2rem;
  font-weight: 700;
  color: #fff;
  margin-bottom: 0.5rem;
  word-break: break-word;
}

.lookup-section {
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 0.6rem;
  margin-top: 0.6rem;
}

.section-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #6b7280;
  margin-bottom: 0.3rem;
}

.meanings-head {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #6b7280;
  padding-bottom: 0.25rem;
  margin-bottom: 0.25rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.meanings {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 32vh;
  overflow-y: auto;
}

.meaning {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.m-de {
  color: #f0f0f0;
  font-weight: 600;
  font-size: 0.9rem;
  flex: 1;
}

.m-en {
  color: #c7c9d6;
  font-size: 0.9rem;
  flex: 1;
  text-align: right;
}

.lookup-empty {
  color: var(--ink-faint);
  font-style: italic;
  font-size: 0.85rem;
}

.dict-link {
  display: inline-block;
  margin-top: 0.5rem;
  color: #a5b4fc;
  font-size: 0.8rem;
  text-decoration: none;
}

.dict-link:hover {
  text-decoration: underline;
}

.lookup-body {
  font-size: 0.9rem;
  line-height: 1.5;
  color: #d8d8e0;
  white-space: pre-wrap;
  max-height: 40vh;
  overflow-y: auto;
  min-height: 1.5rem;
}

.lookup-loading {
  color: var(--ink-faint);
  font-style: italic;
}

.lookup-cursor {
  animation: blink 0.7s infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.lookup-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.8rem;
}

.add-deck-btn {
  background: var(--color-action);
  color: white;
  border: none;
  border-radius: 0;
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.add-deck-btn:hover:not(:disabled) {
  background: var(--color-action-hover);
}

.add-deck-btn.added {
  background: #059669;
}

.add-deck-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .add-deck-btn {
    min-height: 44px;
  }
}
</style>
