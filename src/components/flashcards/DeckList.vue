<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useFlashcardStore } from '@/stores/flashcard'
import { voiceAvailable } from '@/services/capabilities'

const emit = defineEmits<{
  open: [deckId: string]
  create: []
  delete: [deckId: string]
}>()

const router = useRouter()
const store = useFlashcardStore()
const decks = computed(() => Array.from(store.decks.values()))
const dueCounts = computed(() => store.getDueCounts())

function startFrenzy(deckId: string) {
  router.push({ name: 'flashcard-frenzy', query: { deckIds: deckId } })
}

function startSpeak(deckId: string) {
  router.push({ name: 'flashcard-speak', params: { deckId } })
}
</script>

<template>
  <div class="deck-list">
    <div class="deck-list-header">
      <h2>Your Decks</h2>
      <button class="btn-create" @click="emit('create')">+ New Deck</button>
    </div>

    <div v-if="decks.length === 0" class="empty-state">
      <p>No flashcard decks yet. Create one to get started!</p>
    </div>

    <div v-else class="decks">
      <div
        v-for="deck in decks"
        :key="deck.id"
        class="deck-card"
        @click="emit('open', deck.id)"
      >
        <div class="deck-info">
          <span class="deck-name">{{ deck.name }}</span>
          <span v-if="deck.description" class="deck-description">{{ deck.description }}</span>
        </div>
        <div class="deck-meta">
          <span
            v-if="(dueCounts.get(deck.id) ?? 0) > 0"
            class="due-badge"
            data-testid="due-badge"
          >{{ dueCounts.get(deck.id) }} due</span>
          <button
            class="btn-frenzy"
            :disabled="(dueCounts.get(deck.id) ?? 0) === 0"
            @click.stop="startFrenzy(deck.id)"
          >Frenzy</button>
          <button
            v-if="voiceAvailable"
            class="btn-speak"
            :disabled="(dueCounts.get(deck.id) ?? 0) === 0"
            @click.stop="startSpeak(deck.id)"
          >Speak</button>
          <button
            class="btn-delete"
            @click.stop="emit('delete', deck.id)"
          >✕</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.deck-list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.deck-list-header h2 {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-ink);
  margin: 0;
}

.btn-create {
  padding: 0.5rem 1rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.decks {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.deck-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--color-surface);
  border: 2px solid var(--ink);
  border-radius: 0;
  padding: 1rem 1.25rem;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.deck-card:hover {
  border-color: var(--ink);
  box-shadow: var(--shadow-offset-sm);
  transform: translate(-2px, -2px);
}

.deck-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.deck-name {
  font-weight: 600;
  color: var(--color-ink);
}

.deck-description {
  font-size: 0.85rem;
  color: var(--ink-faint);
}

.deck-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.due-badge {
  background: var(--surface);
  color: var(--ink);
  border: 2px solid var(--ink);
  border-radius: 0;
  padding: 0.2rem 0.6rem;
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 700;
}

.btn-frenzy {
  padding: 0.35rem 0.8rem;
  background: var(--yellow);
  color: var(--ink);
  border: 2px solid var(--ink);
  border-radius: 0;
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s;
  min-height: 32px;
}

.btn-frenzy:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.btn-frenzy:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-speak {
  padding: 0.35rem 0.8rem;
  background: var(--color-primary, #3b82f6);
  color: #fff;
  border: 2px solid var(--ink);
  border-radius: 0;
  font-family: var(--font-display);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s;
  min-height: 32px;
}

.btn-speak:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.btn-speak:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-delete {
  background: none;
  border: none;
  color: #bbb;
  font-size: 1rem;
  cursor: pointer;
  padding: 0.25rem;
  transition: color 0.15s;
}

.btn-delete:hover {
  color: #ef4444;
}

.empty-state {
  text-align: center;
  color: var(--ink-faint);
  padding: 2rem;
}

@media (max-width: 480px) {
  .deck-card {
    padding: var(--card-padding);
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .deck-meta {
    width: 100%;
    justify-content: flex-end;
  }

  .btn-delete {
    min-width: 44px;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
