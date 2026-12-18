<script setup lang="ts">
import type { Agent } from '@/types'
import AgentCard from './AgentCard.vue'

defineProps<{
  agents: Agent[]
  activeAgentId: string
  messageCounts?: Map<string, number>
}>()

const emit = defineEmits<{
  select: [agentId: string]
  delete: [agentId: string]
  create: []
}>()
</script>

<template>
  <div class="agent-selector">
    <div class="agents-list">
      <AgentCard
        v-for="agent in agents"
        :key="agent.id"
        :agent="agent"
        :active="agent.id === activeAgentId"
        :message-count="messageCounts?.get(agent.id) ?? 0"
        @select="emit('select', $event)"
        @delete="emit('delete', $event)"
      />
    </div>
    <button class="create-agent-btn" @click="emit('create')">
      + New Agent
    </button>
  </div>
</template>

<style scoped>
.agent-selector {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.agents-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.agents-list .agent-card {
  min-width: 160px;
  flex: 1;
}

.create-agent-btn {
  padding: 0.6rem 1rem;
  background: var(--color-surface);
  border: 2px dashed var(--color-border);
  border-radius: 0;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 0.9rem;
  font-family: inherit;
  transition: border-color 0.2s, color 0.2s;
  align-self: flex-start;
}

.create-agent-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

@media (max-width: 480px) {
  .agents-list {
    flex-direction: column;
  }

  .create-agent-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
