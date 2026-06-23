<script setup lang="ts">
import { computed } from 'vue'
import type { MessageWithCorrections, CorrectionError } from '@/types'
import ErrorHighlight from '@/components/corrections/ErrorHighlight.vue'
import NoErrorsBadge from '@/components/common/NoErrorsBadge.vue'
import { useCorrections } from '@/composables/useCorrections'
import { useChatStore } from '@/stores/chat'

const props = defineProps<{ message: MessageWithCorrections; agentId?: string }>()
const emit = defineEmits<{
  'ask-why': [question: string]
  lookup: [payload: { text: string; context: string; x: number; y: number }]
}>()

const chatStore = useChatStore()
const corrections = useCorrections()

const isUser = computed(() => props.message.role === 'user')
const isCorrected = computed(() => props.message.content.startsWith('[Corrected] '))
const displayContent = computed(() =>
  isCorrected.value ? props.message.content.slice('[Corrected] '.length) : props.message.content,
)
const status = computed(() => props.message.correctionsStatus)
const payload = computed(() => props.message.corrections)

const formattedTime = computed(() => {
  const d = new Date(props.message.timestamp)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
})

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function renderMarkdown(text: string): string {
  const escaped = escapeHtml(text)
  return escaped
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>')
}

function onContextMenu(e: MouseEvent) {
  const selection = window.getSelection()
  const raw = selection?.toString() ?? ''
  // Strip surrounding whitespace and punctuation so "Haus." looks up as "Haus".
  const text = raw.replace(/^[\s"“”'„.,!?;:()«»]+|[\s"“”'„.,!?;:()«»]+$/g, '')
  if (!text) return // nothing meaningful selected — let the native menu open

  // Only act on selections that live inside this message's content.
  const target = e.currentTarget as HTMLElement
  if (selection && selection.rangeCount > 0) {
    if (!target.contains(selection.getRangeAt(0).commonAncestorContainer)) return
  }

  e.preventDefault()
  emit('lookup', { text, context: displayContent.value, x: e.clientX, y: e.clientY })
}

function onAskWhy(error: CorrectionError) {
  emit('ask-why', `Warum ist "${error.original}" falsch? Kannst du es erklären?`)
}

function onApplyOne(errorIndex: number) {
  if (!payload.value) return
  const corrected = corrections.applyCorrection(
    displayContent.value,
    payload.value.errors,
    errorIndex,
  )
  const agentId = props.agentId ?? chatStore.activeAgentId
  chatStore.insertCorrectedMessage(agentId, corrected)
}

function onApplyAll() {
  if (!payload.value) return
  const corrected = corrections.applyAllCorrections(displayContent.value, payload.value.errors)
  const agentId = props.agentId ?? chatStore.activeAgentId
  chatStore.insertCorrectedMessage(agentId, corrected)
}
</script>

<template>
  <div
    class="message-wrap"
    :class="[isUser ? 'message-user' : 'message-assistant', { 'message-corrected': isCorrected }]"
  >
    <div class="message-bubble">
      <!-- assistant message -->
      <div
        v-if="!isUser"
        class="message-content markdown"
        v-html="renderMarkdown(message.content)"
        @contextmenu="onContextMenu"
      />

      <!-- corrected user message -->
      <template v-else-if="isCorrected">
        <div class="corrected-label">✓ Corrected</div>
        <div class="message-content">{{ displayContent }}</div>
      </template>

      <!-- user message with error highlights -->
      <template v-else-if="status === 'resolved' && payload?.hasErrors">
        <div class="message-content">
          <ErrorHighlight
            :content="displayContent"
            :errors="payload.errors"
            @ask-why="onAskWhy"
            @apply-one="onApplyOne"
            @apply-all="onApplyAll"
          />
        </div>
        <div v-if="payload.overallFeedback" class="overall-feedback">
          {{ payload.overallFeedback }}
        </div>
        <button
          v-if="payload.errors.length > 1"
          class="apply-all-btn"
          @click="onApplyAll"
        >Apply all corrections</button>
      </template>

      <!-- user message — no errors -->
      <template v-else-if="status === 'resolved' && payload && !payload.hasErrors">
        <div class="message-content">{{ displayContent }}</div>
        <NoErrorsBadge :feedback="payload.overallFeedback" />
      </template>

      <!-- user message — corrections still pending -->
      <template v-else-if="status === 'pending'">
        <div class="message-content">{{ displayContent }}</div>
        <span class="corrections-loading">·</span>
      </template>

      <!-- user message — plain (failed or no corrections) -->
      <template v-else>
        <div class="message-content">{{ displayContent }}</div>
      </template>

      <div class="message-time">{{ formattedTime }}</div>
    </div>
  </div>
</template>

<style scoped>
.message-wrap {
  display: flex;
  margin-bottom: 0.75rem;
  animation: messageAppear 0.2s ease;
}

@keyframes messageAppear {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.message-user {
  justify-content: flex-end;
}

.message-assistant {
  justify-content: flex-start;
}

.message-bubble {
  max-width: 75%;
  padding: 0.65rem 0.95rem;
  border-radius: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}

.message-user .message-bubble {
  background: var(--color-primary);
  color: white;
  border-bottom-right-radius: 4px;
}

.message-assistant .message-bubble {
  background: #f0f0f0;
  color: var(--color-ink);
  border-bottom-left-radius: 4px;
}

.message-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message-time {
  font-size: 0.7rem;
  opacity: 0.6;
  margin-top: 0.3rem;
  text-align: right;
}

.markdown :deep(strong) {
  font-weight: 700;
}

.markdown :deep(em) {
  font-style: italic;
}

.markdown :deep(code) {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 0;
  padding: 0.1rem 0.3rem;
  font-family: monospace;
  font-size: 0.9em;
}

.message-corrected .message-bubble {
  background: #d1fae5;
  color: #065f46;
  border: 1px solid #34d399;
}

.corrected-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: #059669;
  margin-bottom: 0.2rem;
  letter-spacing: 0.02em;
}

.apply-all-btn {
  margin-top: 0.4rem;
  background: var(--color-primary);
  color: white;
  border: none;
  border-radius: 0;
  padding: 0.25rem 0.6rem;
  font-size: 0.78rem;
  cursor: pointer;
  font-weight: 600;
}

.apply-all-btn:hover {
  background: var(--color-primary-dark);
}

.corrections-loading {
  display: inline-block;
  font-size: 0.7rem;
  color: rgba(255, 255, 255, 0.5);
  margin-top: 0.2rem;
  animation: blink 1s infinite;
}

.overall-feedback {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.75);
  margin-top: 0.2rem;
  font-style: italic;
}

@keyframes blink {
  50% { opacity: 0; }
}

@media (max-width: 480px) {
  .message-bubble {
    max-width: 88%;
  }
}
</style>
