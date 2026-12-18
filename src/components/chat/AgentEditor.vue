<script setup lang="ts">
import { ref, computed } from 'vue'
import { useChatStore } from '@/stores/chat'

const props = defineProps<{ agentId?: string }>()
const emit = defineEmits<{ close: []; saved: [agentId: string] }>()

const chatStore = useChatStore()
const agent = computed(() => props.agentId ? chatStore.agents.get(props.agentId) : null)

const name = ref(agent.value?.name ?? '')
const avatar = ref(agent.value?.avatar ?? '🤖')
const persona = ref(agent.value?.persona ?? '')

const AVATAR_SUGGESTIONS = ['🤖', '👨‍🏫', '👩‍🏫', '🧑‍🎓', '👩‍💼', '🦊', '🐧', '🌟']

function save() {
  if (!name.value.trim() || !persona.value.trim()) return
  if (props.agentId && agent.value) {
    const a = chatStore.agents.get(props.agentId)!
    a.name = name.value.trim()
    a.avatar = avatar.value
    a.persona = persona.value.trim()
    chatStore.agents.set(props.agentId, a)
    emit('saved', props.agentId)
  } else {
    const newAgent = chatStore.createAgent({
      name: name.value.trim(),
      avatar: avatar.value,
      persona: persona.value.trim(),
    })
    emit('saved', newAgent.id)
  }
}
</script>

<template>
  <div class="agent-editor">
    <div class="editor-header">
      <h3>{{ agentId ? 'Edit Agent' : 'New Agent' }}</h3>
      <button class="btn-close" @click="emit('close')">✕</button>
    </div>

    <div class="form-group">
      <label>Name</label>
      <input v-model="name" type="text" class="input" placeholder="e.g. Frau Schmidt" />
    </div>

    <div class="form-group">
      <label>Avatar</label>
      <div class="avatar-picker">
        <button
          v-for="emoji in AVATAR_SUGGESTIONS"
          :key="emoji"
          class="avatar-option"
          :class="{ active: avatar === emoji }"
          @click="avatar = emoji"
        >{{ emoji }}</button>
        <input v-model="avatar" type="text" class="avatar-input" maxlength="2" />
      </div>
    </div>

    <div class="form-group">
      <label>Persona / System Prompt</label>
      <p class="field-hint">Describe how this agent should behave, their teaching style, and what topics they focus on.</p>
      <textarea
        v-model="persona"
        class="textarea"
        rows="5"
        placeholder="You are a strict German teacher who corrects every grammar mistake immediately..."
      />
    </div>

    <div class="editor-actions">
      <button class="btn-cancel" @click="emit('close')">Cancel</button>
      <button
        class="btn-save"
        :disabled="!name.trim() || !persona.trim()"
        @click="save"
      >{{ agentId ? 'Save Changes' : 'Create Agent' }}</button>
    </div>
  </div>
</template>

<style scoped>
.agent-editor {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.editor-header h3 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.1rem;
  cursor: pointer;
  color: var(--ink-faint);
  padding: 0.2rem;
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

.field-hint {
  font-size: 0.8rem;
  color: var(--ink-faint);
  margin: 0;
}

.input,
.textarea {
  padding: 0.55rem 0.9rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  font-size: 0.95rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.input:focus,
.textarea:focus {
  border-color: var(--color-primary);
}

.textarea {
  resize: vertical;
}

.avatar-picker {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  align-items: center;
}

.avatar-option {
  width: 36px;
  height: 36px;
  border: 2px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 1.2rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.avatar-option.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.avatar-input {
  width: 50px;
  padding: 0.4rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  font-size: 1rem;
  text-align: center;
  font-family: inherit;
  outline: none;
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-cancel {
  padding: 0.55rem 1.25rem;
  border: 1.5px solid var(--color-border);
  border-radius: 0;
  background: var(--color-surface);
  font-size: 0.9rem;
  cursor: pointer;
  font-family: inherit;
}

.btn-save {
  padding: 0.55rem 1.5rem;
  background: var(--color-action);
  color: #fff;
  border: none;
  border-radius: 0;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: opacity 0.15s;
}

.btn-save:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .editor-actions {
    flex-direction: column;
  }

  .btn-cancel,
  .btn-save {
    width: 100%;
    text-align: center;
  }

  .avatar-option {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }
}
</style>
