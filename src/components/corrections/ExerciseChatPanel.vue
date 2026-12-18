<script setup lang="ts">
import { ref } from 'vue'
import type { MessageWithCorrections } from '@/types'
import { chatCompletion } from '@/services/llm'

const props = defineProps<{
  exercisePrompt: string
  correctAnswer: string
  userAnswer: string
}>()

const SYSTEM_MESSAGE = `You are a German language tutor. Be concise and encouraging.
The learner just attempted this exercise and answered incorrectly.
Exercise prompt: ${props.exercisePrompt}
Correct answer: ${props.correctAnswer}
Learner's answer: ${props.userAnswer}
Help them understand what was wrong and guide them to the correct form.`

const messages = ref<MessageWithCorrections[]>([])
const inputText = ref('')
const isWaiting = ref(false)
const streamingContent = ref('')

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || isWaiting.value) return

  messages.value.push({ role: 'user', content, timestamp: new Date().toISOString() })
  inputText.value = ''
  isWaiting.value = true
  streamingContent.value = ''

  const chatMessages = [
    { role: 'system' as const, content: SYSTEM_MESSAGE },
    ...messages.value.map((m) => ({
      role: m.role as 'user' | 'assistant' | 'system',
      content: m.content,
    })),
  ]

  const tokens: string[] = []
  try {
    for await (const token of chatCompletion(chatMessages, { stream: true })) {
      tokens.push(token)
      streamingContent.value += token
    }
  } catch {
    tokens.push('[AI unavailable — check that the API server runs and Claude is signed in]')
  }

  messages.value.push({
    role: 'assistant',
    content: tokens.join(''),
    timestamp: new Date().toISOString(),
  })
  streamingContent.value = ''
  isWaiting.value = false
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}
</script>

<template>
  <div class="exercise-chat-panel">
    <div class="panel-header">
      <span class="panel-icon">💬</span>
      <h3 class="panel-title">Ask the AI why</h3>
    </div>

    <div class="context-banner">
      <span class="context-label">Your answer:</span>
      <span class="context-wrong">{{ userAnswer }}</span>
      <span class="context-label">Correct:</span>
      <span class="context-correct">{{ correctAnswer }}</span>
    </div>

    <div class="messages-area">
      <div v-if="messages.length === 0" class="empty-hint">
        Ask the AI to explain what went wrong.
      </div>
      <div
        v-for="(msg, idx) in messages"
        :key="idx"
        class="msg"
        :class="msg.role === 'user' ? 'msg-user' : 'msg-ai'"
      >
        {{ msg.content }}
      </div>
      <div v-if="isWaiting && streamingContent" class="msg msg-ai streaming">
        {{ streamingContent }}<span class="cursor">|</span>
      </div>
      <div v-if="isWaiting && !streamingContent" class="typing">···</div>
    </div>

    <div class="input-row">
      <textarea
        v-model="inputText"
        class="panel-input"
        placeholder="Ask why your answer was wrong..."
        rows="1"
        :disabled="isWaiting"
        @keydown="handleKeydown"
      />
      <button
        class="send-btn"
        :disabled="isWaiting || !inputText.trim()"
        @click="sendMessage"
      >➤</button>
    </div>
  </div>
</template>

<style scoped>
.exercise-chat-panel {
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 1rem;
  background: var(--color-background-soft);
  margin-top: 1.5rem;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.panel-icon {
  font-size: 1.2rem;
}

.panel-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
  margin: 0;
}

.context-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: baseline;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.5rem 0.75rem;
  font-size: 0.85rem;
  margin-bottom: 0.75rem;
}

.context-label {
  color: var(--ink-faint);
}

.context-wrong {
  color: #dc2626;
  text-decoration: line-through;
  font-weight: 500;
}

.context-correct {
  color: #059669;
  font-weight: 600;
}

.messages-area {
  max-height: 240px;
  overflow-y: auto;
  margin-bottom: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.empty-hint {
  text-align: center;
  color: #aaa;
  font-size: 0.85rem;
  padding: 1rem 0;
}

.msg {
  padding: 0.5rem 0.75rem;
  border-radius: 0;
  font-size: 0.9rem;
  line-height: 1.5;
  max-width: 85%;
}

.msg-user {
  background: var(--color-action);
  color: white;
  align-self: flex-end;
  border-bottom-right-radius: 2px;
}

.msg-ai {
  background: #f0f0f0;
  color: var(--color-ink);
  align-self: flex-start;
  border-bottom-left-radius: 2px;
}

.typing {
  color: #aaa;
  font-size: 1.2rem;
  letter-spacing: 0.1em;
  padding: 0.3rem;
}

.cursor {
  animation: blink 0.7s infinite;
}

@keyframes blink {
  50% { opacity: 0; }
}

.input-row {
  display: flex;
  gap: 0.5rem;
  align-items: flex-end;
}

.panel-input {
  flex: 1;
  border: 1px solid var(--color-border);
  border-radius: 0;
  padding: 0.5rem;
  font-size: 0.9rem;
  resize: none;
  font-family: inherit;
  outline: none;
  background: var(--color-surface);
}

.panel-input:focus {
  border-color: var(--color-primary);
}

.send-btn {
  background: var(--color-action);
  color: white;
  border: none;
  border-radius: 0;
  width: 36px;
  height: 36px;
  cursor: pointer;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.send-btn:hover:not(:disabled) {
  background: var(--color-action-hover);
}

@media (max-width: 480px) {
  .send-btn {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }

  .panel-input {
    font-size: 16px;
  }
}
</style>
