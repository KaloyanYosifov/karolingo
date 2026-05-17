<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChatStore } from '@/stores/chat'
import { useSettingsStore } from '@/stores/settings'
import AgentSelector from '@/components/chat/AgentSelector.vue'
import AgentEditor from '@/components/chat/AgentEditor.vue'
import ChatMessage from '@/components/chat/ChatMessage.vue'
import ChatInput from '@/components/chat/ChatInput.vue'
import CorrectionSummary from '@/components/corrections/CorrectionSummary.vue'
import type { Agent } from '@/types'

const route = useRoute()
const router = useRouter()
const chatStore = useChatStore()
const settingsStore = useSettingsStore()

const isWaiting = ref(false)
const prefillText = ref('')
const showSummary = ref(false)

function onAskWhy(question: string) {
  prefillText.value = question
  // reset after a tick so the watcher in ChatInput fires again if same question repeated
  nextTick(() => { prefillText.value = '' })
}
const streamingContent = ref('')
const llmUnavailable = ref(false)
const messagesEnd = ref<HTMLElement | null>(null)
const showAgentSelector = ref(true)
const showAgentEditor = ref(false)

const agentsList = computed(() => Array.from(chatStore.agents.values()))
const activeAgent = computed(() => chatStore.agents.get(chatStore.activeAgentId))
const activeMemory = computed(() => chatStore.agentMemories.get(chatStore.activeAgentId))
const messages = computed(() => activeMemory.value?.conversationHistory ?? [])

const messageCounts = computed(() => {
  const map = new Map<string, number>()
  for (const [id, mem] of chatStore.agentMemories.entries()) {
    map.set(id, mem.totalMessages)
  }
  return map
})

onMounted(() => {
  const agentId = route.params.agentId as string
  if (agentId && chatStore.agents.has(agentId)) {
    chatStore.switchAgent(agentId)
    showAgentSelector.value = false
  }
  scrollToBottom()
})

watch(
  () => route.params.agentId,
  (agentId) => {
    if (agentId && chatStore.agents.has(agentId as string)) {
      chatStore.switchAgent(agentId as string)
    }
  },
)

async function scrollToBottom() {
  await nextTick()
  messagesEnd.value?.scrollIntoView({ behavior: 'smooth' })
}

watch(messages, scrollToBottom, { deep: true })

function selectAgent(agentId: string) {
  chatStore.switchAgent(agentId)
  router.push(`/chat/${agentId}`)
  showAgentSelector.value = false
}

function deleteAgent(agentId: string) {
  if (agentId === chatStore.activeAgentId) {
    chatStore.switchAgent('herr-streng')
  }
  chatStore.deleteAgent(agentId)
}

function openAgentCreator() {
  showAgentEditor.value = true
}

function onAgentCreated(agentId: string) {
  showAgentEditor.value = false
  selectAgent(agentId)
}

function clearContext() {
  if (confirm(`Clear all messages with ${activeAgent.value?.name ?? 'this agent'}?`)) {
    chatStore.clearAgentMemory(chatStore.activeAgentId)
  }
}

async function sendMessage(text: string) {
  if (isWaiting.value) return

  isWaiting.value = true
  streamingContent.value = ''
  llmUnavailable.value = false

  await scrollToBottom()

  await chatStore.sendMessage(chatStore.activeAgentId, text, (token) => {
    streamingContent.value += token
    if (token.includes('[AI unavailable')) {
      llmUnavailable.value = true
    }
    scrollToBottom()
  })

  streamingContent.value = ''
  isWaiting.value = false
  await scrollToBottom()
}
</script>

<template>
  <div class="chat-view">
    <header class="chat-header">
      <div class="agent-info" v-if="activeAgent">
        <span class="agent-avatar">{{ activeAgent.avatar || '🤖' }}</span>
        <div>
          <div class="agent-name">{{ activeAgent.name }}</div>
          <div class="agent-count">{{ messages.length }} messages</div>
        </div>
      </div>
      <div class="header-actions">
        <button
          class="corrections-toggle-btn"
          :class="{ active: settingsStore.correctionsEnabled }"
          @click="settingsStore.toggleCorrections()"
          :title="settingsStore.correctionsEnabled ? 'Disable inline corrections' : 'Enable inline corrections'"
        >
          ✏️ {{ settingsStore.correctionsEnabled ? 'Corrections ON' : 'Corrections OFF' }}
        </button>
        <button class="summary-btn" @click="showSummary = !showSummary" title="Correction Summary">
          📋
        </button>
        <button class="clear-btn" @click="clearContext" title="Clear conversation">
          🗑️
        </button>
        <button class="toggle-selector-btn" @click="showAgentSelector = !showAgentSelector">
          {{ showAgentSelector ? 'Hide Agents ▲' : 'Switch Agent ▼' }}
        </button>
      </div>
    </header>

    <div v-if="showSummary" class="summary-panel">
      <CorrectionSummary @close="showSummary = false" />
    </div>

    <div v-if="showAgentSelector" class="agent-selector-panel">
      <AgentEditor
        v-if="showAgentEditor"
        @close="showAgentEditor = false"
        @saved="onAgentCreated"
      />
      <AgentSelector
        v-else
        :agents="agentsList"
        :active-agent-id="chatStore.activeAgentId"
        :message-counts="messageCounts"
        @select="selectAgent"
        @delete="deleteAgent"
        @create="openAgentCreator"
      />
    </div>

    <div v-if="llmUnavailable" class="llm-unavailable-banner">
      ⚠️ AI teacher unavailable — please check your local LLM connection.
    </div>

    <main class="messages-area" ref="messagesArea">
      <div v-if="messages.length === 0" class="empty-chat">
        <div class="empty-icon">{{ activeAgent?.avatar || '🤖' }}</div>
        <p>Start a conversation with <strong>{{ activeAgent?.name }}</strong></p>
        <p class="empty-hint">Type in German to practice your skills!</p>
      </div>

      <ChatMessage
        v-for="(msg, idx) in messages"
        :key="idx"
        :message="msg"
        :agent-id="chatStore.activeAgentId"
        @ask-why="onAskWhy"
      />

      <div v-if="isWaiting && streamingContent" class="streaming-message">
        <div class="message-bubble streaming">
          {{ streamingContent }}
          <span class="cursor">|</span>
        </div>
      </div>

      <div v-if="isWaiting && !streamingContent" class="typing-indicator">
        <span />
        <span />
        <span />
      </div>

      <div ref="messagesEnd" />
    </main>

    <footer class="chat-footer">
      <ChatInput
        :disabled="isWaiting"
        :prefill-text="prefillText"
        @send="sendMessage"
      />
    </footer>
  </div>
</template>

<style scoped>
.chat-view {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  max-width: 1100px;
  margin: 0 auto;
  width: 100%;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 0;
  border-bottom: 1px solid #e0e0e0;
  margin-bottom: 0.75rem;
}

.agent-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.agent-avatar {
  font-size: 2rem;
}

.agent-name {
  font-weight: 600;
  font-size: 1rem;
}

.agent-count {
  font-size: 0.75rem;
  color: #888;
}

.toggle-selector-btn {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem 0.75rem;
  font-size: 0.85rem;
  cursor: pointer;
  color: #555;
}

.agent-selector-panel {
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #e0e0e0;
  margin-bottom: 0.75rem;
}

.llm-unavailable-banner {
  background: #fef3c7;
  border: 1px solid #fbbf24;
  border-radius: 8px;
  padding: 0.65rem 1rem;
  font-size: 0.9rem;
  color: #92400e;
  margin-bottom: 0.75rem;
}

.messages-area {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem 0;
}

.empty-chat {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  color: #888;
  gap: 0.5rem;
}

.empty-icon {
  font-size: 3rem;
}

.empty-hint {
  font-size: 0.85rem;
  opacity: 0.7;
}

.streaming-message {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 0.75rem;
}

.message-bubble.streaming {
  background: #f0f0f0;
  border-radius: 16px;
  border-bottom-left-radius: 4px;
  padding: 0.65rem 0.95rem;
  max-width: 75%;
  font-size: 0.95rem;
  line-height: 1.5;
}

.cursor {
  animation: blink 0.7s infinite;
}

@keyframes blink {
  50% { opacity: 0; }
}

.typing-indicator {
  display: flex;
  gap: 0.3rem;
  padding: 0.75rem;
}

.typing-indicator span {
  width: 8px;
  height: 8px;
  background: #ccc;
  border-radius: 50%;
  animation: bounce 1.2s infinite;
}

.typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

@keyframes bounce {
  0%, 80%, 100% { transform: translateY(0); }
  40% { transform: translateY(-6px); }
}

.chat-footer {
  padding-top: 0.75rem;
  border-top: 1px solid #e0e0e0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.corrections-toggle-btn {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  color: #888;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}

.corrections-toggle-btn.active {
  background: #e0e7ff;
  border-color: #4361ee;
  color: #4361ee;
}

.corrections-toggle-btn:hover {
  background: #f5f5f5;
}

.corrections-toggle-btn.active:hover {
  background: #c7d2fe;
}

.summary-btn {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
  font-size: 1rem;
  cursor: pointer;
}

.summary-btn:hover {
  background: #f5f5f5;
}

.clear-btn {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
  font-size: 1rem;
  cursor: pointer;
}

.clear-btn:hover {
  background: #fff0f0;
  border-color: #fca5a5;
}

.summary-panel {
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  padding: 1rem;
  margin-bottom: 0.75rem;
  background: #fafafa;
}

@media (max-width: 480px) {
  .chat-view {
    flex: 1;
  }

  .chat-header {
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .header-actions {
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .corrections-toggle-btn {
    font-size: 0.75rem;
    padding: 0.35rem 0.5rem;
  }

  .toggle-selector-btn {
    font-size: 0.75rem;
    padding: 0.35rem 0.5rem;
  }

  .agent-avatar {
    font-size: 1.5rem;
  }

  .message-bubble.streaming {
    max-width: 88%;
  }
}
</style>
