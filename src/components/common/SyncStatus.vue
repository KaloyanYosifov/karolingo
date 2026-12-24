<script setup lang="ts">
import { syncStatus } from '@/services/stateSync'
</script>

<template>
  <div v-if="syncStatus.conflict" class="sync-banner conflict" role="alert">
    <span>Another device saved newer progress. Repeat your last changes.</span>
    <button aria-label="Close" @click="syncStatus.conflict = false">✕</button>
  </div>
  <div v-if="syncStatus.restored" class="sync-banner conflict" role="alert">
    <span>
      The server data was restored. The app kept a copy of this browser's data. You can export it
      in Settings.
    </span>
    <button aria-label="Close" @click="syncStatus.restored = false">✕</button>
  </div>
  <div v-if="syncStatus.failed" class="sync-banner failed" role="status">
    <span>Not saved. The app will try again.</span>
  </div>
</template>

<style scoped>
.sync-banner {
  border: var(--border-w) solid var(--ink);
  box-shadow: var(--shadow-offset-sm);
  padding: 0.7rem 1rem;
  margin-bottom: 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 0.9rem;
}

.sync-banner.failed {
  background: var(--yellow-soft);
  color: var(--ink);
}

.sync-banner.conflict {
  background: var(--red);
  color: var(--paper);
}

.sync-banner button {
  background: none;
  border: none;
  cursor: pointer;
  color: inherit;
  font-size: 1rem;
  padding: 0.1rem;
}
</style>
