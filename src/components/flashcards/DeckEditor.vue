<script setup lang="ts">
import { ref, computed } from 'vue'
import { useFlashcardStore } from '@/stores/flashcard'
import type { Flashcard } from '@/types'

const props = defineProps<{ deckId?: string }>()
const emit = defineEmits<{ close: []; saved: [deckId: string] }>()

const store = useFlashcardStore()
const deck = computed(() => props.deckId ? store.decks.get(props.deckId) : null)
const deckCards = computed(() =>
  props.deckId
    ? Array.from(store.cards.values()).filter((c) => c.deckId === props.deckId)
    : [],
)

const deckName = ref(deck.value?.name ?? '')
const deckDesc = ref(deck.value?.description ?? '')

const cardFront = ref('')
const cardBack = ref('')

function saveDeck() {
  if (!deckName.value.trim()) return
  if (props.deckId) {
    const d = store.decks.get(props.deckId)
    if (d) {
      d.name = deckName.value.trim()
      d.description = deckDesc.value.trim() || undefined
      store.decks.set(props.deckId, d)
      emit('saved', props.deckId)
    }
  } else {
    const newDeck = store.createDeck({ name: deckName.value.trim(), description: deckDesc.value.trim() || undefined })
    emit('saved', newDeck.id)
  }
}

function addCard() {
  if (!cardFront.value.trim() || !cardBack.value.trim() || !props.deckId) return
  store.addCard({ front: cardFront.value.trim(), back: cardBack.value.trim(), deckId: props.deckId })
  cardFront.value = ''
  cardBack.value = ''
}
</script>

<template>
  <div class="deck-editor">
    <div class="editor-header">
      <h2>{{ deckId ? 'Edit Deck' : 'New Deck' }}</h2>
      <button class="btn-close" @click="emit('close')">✕</button>
    </div>

    <div class="form-group">
      <label>Deck Name</label>
      <input v-model="deckName" type="text" placeholder="e.g. B1 Vocabulary" class="input" />
    </div>

    <div class="form-group">
      <label>Description (optional)</label>
      <input v-model="deckDesc" type="text" placeholder="Short description..." class="input" />
    </div>

    <button class="btn-save" @click="saveDeck">
      {{ deckId ? 'Save Changes' : 'Create Deck' }}
    </button>

    <template v-if="deckId">
      <hr class="divider" />
      <h3>Add Card</h3>
      <div class="card-form">
        <input v-model="cardFront" type="text" placeholder="Front (German)" class="input" />
        <input v-model="cardBack" type="text" placeholder="Back (English)" class="input" />
        <button class="btn-add-card" @click="addCard">Add Card</button>
      </div>

      <div v-if="deckCards.length > 0" class="card-list">
        <div v-for="card in deckCards" :key="card.id" class="card-item">
          <span class="card-front">{{ card.front }}</span>
          <span class="card-sep">→</span>
          <span class="card-back">{{ card.back }}</span>
          <button class="btn-del-card" @click="store.deleteCard(card.id)">✕</button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.deck-editor {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.editor-header h2 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.1rem;
  cursor: pointer;
  color: var(--ink-faint);
  padding: 0.25rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.form-group label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.input {
  padding: 0.55rem 0.9rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  font-size: 0.95rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.input:focus {
  border-color: var(--color-primary);
}

.btn-save {
  padding: 0.65rem 1.5rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  align-self: flex-start;
}

.divider {
  border: none;
  border-top: 1px solid var(--color-border);
  margin: 0.5rem 0;
}

.card-form {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.btn-add-card {
  padding: 0.55rem 1rem;
  background: #22c55e;
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-height: 200px;
  overflow-y: auto;
}

.card-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.75rem;
  background: var(--color-background);
  border-radius: 0;
  font-size: 0.9rem;
}

.card-front { font-weight: 600; }
.card-sep { color: #aaa; }
.card-back { flex: 1; color: var(--color-text-muted); }

.btn-del-card {
  background: none;
  border: none;
  color: #ccc;
  cursor: pointer;
  font-size: 0.9rem;
  padding: 0.1rem;
}

.btn-del-card:hover { color: #ef4444; }

@media (max-width: 480px) {
  .card-form {
    flex-direction: column;
  }

  .card-form input {
    width: 100%;
  }

  .btn-save {
    width: 100%;
    text-align: center;
  }
}
</style>
