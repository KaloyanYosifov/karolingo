<script setup lang="ts">
import { ref, computed } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useChatStore } from '@/stores/chat'
import AgentEditor from '@/components/chat/AgentEditor.vue'
import BackupPanel from '@/components/settings/BackupPanel.vue'
import { BEFORE_RESTORE } from '@/services/backup'
import { voiceAvailable } from '@/services/capabilities'

const settingsStore = useSettingsStore()
const chatStore = useChatStore()

const showAgentEditor = ref(false)
const editingAgentId = ref<string | undefined>(undefined)

const agents = computed(() => Array.from(chatStore.agents.values()))

const CATEGORIES = ['daily-life', 'shopping', 'work', 'travel', 'culture', 'food', 'health', 'education']

function toggleCategory(cat: string) {
  const cats = [...settingsStore.preferredCategories]
  const idx = cats.indexOf(cat)
  if (idx >= 0) cats.splice(idx, 1)
  else cats.push(cat)
  settingsStore.updateSettings({ preferredCategories: cats })
}

function openCreateAgent() {
  editingAgentId.value = undefined
  showAgentEditor.value = true
}

function openEditAgent(id: string) {
  editingAgentId.value = id
  showAgentEditor.value = true
}

function deleteAgent(id: string) {
  chatStore.deleteAgent(id)
}

function onAgentSaved() {
  showAgentEditor.value = false
}

const RESET_TEXT =
  'This removes the data in this browser and loads the saved copy from the server. Changes that are not saved yet are lost.'

function resetBrowser() {
  if (confirm(RESET_TEXT)) {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('pre-sync:') || key.startsWith(BEFORE_RESTORE)) continue
      localStorage.removeItem(key)
    }
    window.location.reload()
  }
}
</script>

<template>
  <div class="settings-view">
    <h1>Settings</h1>

    <section class="settings-section">
      <h2>Exercise Settings</h2>
      <div class="setting-row">
        <label>
          Session Size: <strong>{{ settingsStore.exerciseSessionSize }}</strong>
        </label>
        <input
          type="range"
          min="5"
          max="30"
          :value="settingsStore.exerciseSessionSize"
          @input="settingsStore.updateSettings({ exerciseSessionSize: +($event.target as HTMLInputElement).value })"
        />
      </div>
      <div class="setting-row">
        <label>
          Review Ratio: <strong>{{ Math.round(settingsStore.reviewRatio * 100) }}%</strong>
        </label>
        <input
          type="range"
          min="0"
          max="0.5"
          step="0.05"
          :value="settingsStore.reviewRatio"
          @input="settingsStore.updateSettings({ reviewRatio: +($event.target as HTMLInputElement).value })"
        />
      </div>
      <div class="setting-row categories">
        <label>Preferred Categories:</label>
        <div class="category-chips">
          <button
            v-for="cat in CATEGORIES"
            :key="cat"
            class="cat-chip"
            :class="{ active: settingsStore.preferredCategories.includes(cat) }"
            @click="toggleCategory(cat)"
          >{{ cat }}</button>
        </div>
      </div>
    </section>

    <section v-if="voiceAvailable" class="settings-section">
      <h2>Speaking Settings</h2>
      <div class="setting-row toggle-row">
        <label for="pron-tips">Pronunciation coaching tips</label>
        <input
          id="pron-tips"
          type="checkbox"
          :checked="settingsStore.pronunciationTipsEnabled"
          @change="settingsStore.togglePronunciationTips()"
        />
      </div>
      <p class="setting-note">
        After each spoken line, show a short AI tip about which sounds to work on.
      </p>
    </section>

    <section class="settings-section">
      <div class="section-header">
        <h2>AI Agents</h2>
        <button
          class="btn-create"
          data-testid="create-agent-btn"
          @click="openCreateAgent"
        >+ New Agent</button>
      </div>

      <div v-if="showAgentEditor" class="agent-editor-wrap">
        <AgentEditor
          :agent-id="editingAgentId"
          @close="showAgentEditor = false"
          @saved="onAgentSaved"
        />
      </div>

      <div class="agent-list">
        <div v-for="agent in agents" :key="agent.id" class="agent-row">
          <span class="agent-avatar">{{ agent.avatar ?? '🤖' }}</span>
          <div class="agent-info">
            <span class="agent-name">{{ agent.name }}</span>
            <span v-if="agent.isDefault" class="default-tag">Default</span>
          </div>
          <div class="agent-actions">
            <button class="btn-edit" @click="openEditAgent(agent.id)">Edit</button>
            <button
              v-if="!agent.isDefault"
              class="btn-delete-agent"
              data-testid="delete-agent-btn"
              @click="deleteAgent(agent.id)"
            >✕</button>
          </div>
        </div>
      </div>
    </section>

    <section class="settings-section danger-zone">
      <h2>Data Management</h2>
      <BackupPanel />
      <button class="btn-danger" @click="resetBrowser">Reset this browser</button>
      <p class="danger-note">{{ RESET_TEXT }}</p>
    </section>
  </div>
</template>

<style scoped>
.settings-view {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.settings-view h1 {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
  margin: 0;
}

.settings-section {
  background: var(--color-surface);
  border: var(--border-w) solid var(--ink);
  border-radius: 0;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.settings-section h2 {
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-header h2 {
  margin: 0;
}

.setting-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.setting-row label {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.toggle-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  max-width: 300px;
}

.setting-note {
  font-size: 0.8rem;
  color: var(--ink-faint);
  margin: 0;
}

.setting-row input[type="range"] {
  width: 100%;
  max-width: 300px;
}

.category-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.cat-chip {
  padding: 0.3rem 0.75rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 0.8rem;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}

.cat-chip.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

.btn-create {
  padding: 0.45rem 0.9rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.agent-editor-wrap {
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1.25rem;
  background: var(--color-background);
}

.agent-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.agent-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  background: var(--color-background);
  border-radius: 0;
}

.agent-avatar {
  font-size: 1.25rem;
}

.agent-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.agent-name {
  font-weight: 600;
  font-size: 0.95rem;
}

.default-tag {
  font-size: 0.7rem;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  padding: 0.1rem 0.4rem;
  border-radius: 0;
  font-weight: 600;
}

.agent-actions {
  display: flex;
  gap: 0.4rem;
}

.btn-edit {
  padding: 0.3rem 0.7rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 0.8rem;
  cursor: pointer;
  font-family: inherit;
}

.btn-delete-agent {
  padding: 0.3rem 0.6rem;
  border: 1.5px solid #f87171;
  border-radius: 0;
  background: var(--color-surface);
  color: #ef4444;
  font-size: 0.8rem;
  cursor: pointer;
  font-family: inherit;
}

.danger-zone {
  border-color: #fecaca;
}

.btn-danger {
  padding: 0.6rem 1.25rem;
  background: #ef4444;
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  align-self: flex-start;
}

.danger-note {
  font-size: 0.85rem;
  color: var(--ink-faint);
  margin: 0;
}

@media (max-width: 480px) {
  .settings-section {
    padding: var(--card-padding);
  }

  .setting-row input[type="range"] {
    max-width: 100%;
  }

  .section-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .agent-row {
    flex-wrap: wrap;
  }
}
</style>
