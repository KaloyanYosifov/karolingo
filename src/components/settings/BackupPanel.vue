<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BEFORE_RESTORE,
  STATE_KEYS,
  buildBackup,
  parseBackup,
  summarizeFlashcards,
  type Backup,
  type FlashcardSummary,
} from '@/services/backup'
import { replaceState, saveNow } from '@/services/stateSync'
import { apiGet } from '@/services/api'

const summary = summarizeFlashcards(localStorage.getItem('flashcard') ?? '{}')

function describeReviews(s: FlashcardSummary): string {
  return s.lastReview
    ? `${s.reviewed} reviewed, last review ${s.lastReview.toLocaleString()}`
    : 'no reviews'
}

const reviewText = computed(() => describeReviews(summary))

const hasCopy = STATE_KEYS.some((key) => localStorage.getItem(BEFORE_RESTORE + key) !== null)

const pending = ref<{ backup: Backup; summary: FlashcardSummary } | null>(null)
const importing = ref(false)
const result = ref<{ text: string; error: boolean } | null>(null)

async function chooseFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  pending.value = null
  result.value = null
  if (!file) return
  try {
    const backup = parseBackup(await file.text())
    pending.value = { backup, summary: summarizeFlashcards(backup.states.flashcard!) }
  } catch (err) {
    result.value = { text: (err as Error).message, error: true }
  }
}

async function importBackup() {
  if (!pending.value) return
  const { backup, summary: fileSummary } = pending.value
  importing.value = true
  result.value = null
  try {
    for (const key of STATE_KEYS) {
      const raw = backup.states[key]
      if (raw !== undefined) await replaceState(key, raw)
    }
    await saveNow()
  } catch {
    result.value = {
      text: 'The import is not saved. Make sure that the server is available, then try again.',
      error: true,
    }
    importing.value = false
    return
  }
  try {
    const snapshot = await apiGet<{ data: string }>('/api/state/flashcard')
    const serverReviewed = summarizeFlashcards(snapshot.data).reviewed
    const counts = `${fileSummary.reviewed} reviewed cards in the file and ${serverReviewed} on the server.`
    result.value =
      serverReviewed === fileSummary.reviewed
        ? { text: `Imported. There are ${counts}`, error: false }
        : { text: `The import is not complete. There are ${counts}`, error: true }
    pending.value = null
  } catch (err) {
    result.value = { text: `Cannot check the server copy: ${(err as Error).message}`, error: true }
  }
  importing.value = false
}

function exportBackup(prefix = '') {
  const backup = buildBackup(prefix)
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `german-b1-backup-${prefix && 'before-restore-'}${backup.exportedAt.slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="backup-panel">
    <p class="backup-summary" data-testid="backup-summary">
      This browser has {{ summary.cards }} cards: {{ reviewText }}.
    </p>
    <button class="btn-export" data-testid="export-backup" @click="exportBackup()">
      Export backup
    </button>
    <p class="backup-note">
      The file has your cards, chats, bookmarks and settings from this browser.
    </p>

    <template v-if="hasCopy">
      <button
        class="btn-export"
        data-testid="export-before-restore"
        @click="exportBackup(BEFORE_RESTORE)"
      >
        Export the copy from before the restore
      </button>
      <p class="backup-note">
        The server data was restored. To use the data that this browser had before, export the
        copy and import the file below.
      </p>
    </template>

    <label class="import-label">
      Import a backup file
      <input
        type="file"
        accept="application/json,.json"
        data-testid="import-file"
        @change="chooseFile"
      />
    </label>
    <template v-if="pending">
      <p class="backup-summary" data-testid="import-summary">
        The file has {{ pending.summary.cards }} cards: {{ describeReviews(pending.summary) }}.
      </p>
      <p class="backup-note">
        The import replaces the cards, chats, bookmarks and settings on all devices.
      </p>
      <button
        class="btn-export"
        data-testid="import-backup"
        :disabled="importing"
        @click="importBackup"
      >
        Import and replace
      </button>
    </template>
    <p
      v-if="result"
      class="import-result"
      :class="{ error: result.error }"
      data-testid="import-result"
    >
      {{ result.text }}
    </p>
  </div>
</template>

<style scoped>
.backup-panel {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.backup-summary {
  font-size: 0.9rem;
  margin: 0;
}

.btn-export {
  padding: 0.6rem 1.25rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  align-self: flex-start;
}

.backup-note {
  font-size: 0.85rem;
  color: var(--ink-faint);
  margin: 0;
}

.import-label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.9rem;
  font-weight: 600;
  margin-top: 0.75rem;
}

.import-result {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--green);
  margin: 0;
}

.import-result.error {
  color: var(--red);
}
</style>
