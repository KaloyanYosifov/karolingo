<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useFlashcardStore } from '@/stores/flashcard'
import DeckList from '@/components/flashcards/DeckList.vue'
import DeckEditor from '@/components/flashcards/DeckEditor.vue'
import wordsData from '@/data/words.json'
import phrasesData from '@/data/phrases.json'
import type { Word, ColloquialPhrase } from '@/types'

const router = useRouter()
const store = useFlashcardStore()

onMounted(() => {
  store.seedDefaultDecks(wordsData as Word[], phrasesData as ColloquialPhrase[])
})

const showEditor = ref(false)
const editingDeckId = ref<string | undefined>(undefined)

const totalDue = computed(() => {
  let count = 0
  for (const [did] of store.decks) {
    count += store.getDueCards(did).length
  }
  return count
})

function openDeck(deckId: string) {
  router.push(`/flashcards/${deckId}`)
}

function openCreate() {
  editingDeckId.value = undefined
  showEditor.value = true
}

function onDeckSaved(deckId: string) {
  showEditor.value = false
  editingDeckId.value = undefined
  router.push(`/flashcards/${deckId}`)
}

function deleteDeck(deckId: string) {
  store.deleteDeck(deckId)
}
</script>

<template>
  <div class="flashcards-view">
    <div class="view-header">
      <h1>Flashcards</h1>
      <div class="header-actions">
        <div v-if="totalDue > 0" class="due-summary">
          <span class="due-count">{{ totalDue }}</span> cards due for review
        </div>
        <button
          class="btn-frenzy-all"
          :disabled="totalDue === 0"
          @click="router.push({ name: 'flashcard-frenzy' })"
        >Frenzy All</button>
      </div>
    </div>

    <div v-if="showEditor" class="editor-panel">
      <DeckEditor
        :deck-id="editingDeckId"
        @close="showEditor = false"
        @saved="onDeckSaved"
      />
    </div>

    <DeckList
      v-else
      @open="openDeck"
      @create="openCreate"
      @delete="deleteDeck"
    />
  </div>
</template>

<style scoped>
.flashcards-view {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.view-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.view-header h1 {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
  margin: 0;
}

.due-summary {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.due-count {
  font-weight: 700;
  color: var(--color-primary);
}

.btn-frenzy-all {
  padding: 0.5rem 1rem;
  background: #f59e0b;
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
}

.btn-frenzy-all:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.editor-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1.5rem;
}

@media (max-width: 480px) {
  .flashcards-view {
    gap: 1rem;
  }

  .view-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }

  .editor-panel {
    padding: var(--card-padding);
  }
}
</style>
