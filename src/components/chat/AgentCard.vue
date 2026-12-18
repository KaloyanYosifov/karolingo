<script setup lang="ts">
import type { Agent } from '@/types'

defineProps<{
  agent: Agent
  active?: boolean
  messageCount?: number
}>()

const emit = defineEmits<{
  select: [agentId: string]
  delete: [agentId: string]
}>()
</script>

<template>
  <div
    class="agent-card"
    :class="{ active }"
    role="button"
    tabindex="0"
    @click="emit('select', agent.id)"
    @keydown.enter="emit('select', agent.id)"
  >
    <div class="agent-avatar">{{ agent.avatar || '🤖' }}</div>
    <div class="agent-info">
      <div class="agent-name">{{ agent.name }}</div>
      <div class="agent-stats">{{ messageCount ?? 0 }} messages</div>
    </div>
    <button
      v-if="!agent.isDefault"
      class="delete-btn"
      title="Delete agent"
      @click.stop="emit('delete', agent.id)"
    >
      ✕
    </button>
    <div v-if="active" class="active-indicator" />
  </div>
</template>

<style scoped>
.agent-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  border-radius: 0;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  position: relative;
}

.agent-card:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.agent-card.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.agent-avatar {
  font-size: 1.75rem;
  line-height: 1;
}

.agent-info {
  flex: 1;
}

.agent-name {
  font-weight: 600;
  font-size: 0.95rem;
}

.agent-stats {
  font-size: 0.75rem;
  color: var(--ink-faint);
}

.delete-btn {
  background: transparent;
  border: none;
  color: #ccc;
  cursor: pointer;
  font-size: 0.85rem;
  padding: 0.25rem;
  border-radius: 0;
  transition: color 0.15s, background 0.15s;
}

.delete-btn:hover {
  color: #dc2626;
  background: #fee2e2;
}

.active-indicator {
  position: absolute;
  right: -2px;
  top: -2px;
  width: 10px;
  height: 10px;
  background: var(--color-action);
  border-radius: 50%;
  border: 2px solid white;
}

@media (max-width: 480px) {
  .agent-card {
    padding: 0.6rem 0.75rem;
  }

  .delete-btn {
    min-width: 44px;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
