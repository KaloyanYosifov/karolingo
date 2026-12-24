<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue'
import VoiceInputButton from './VoiceInputButton.vue'
import { useVisualViewport } from '@/composables/useVisualViewport'
import { voiceAvailable } from '@/services/capabilities'

const props = defineProps<{ disabled?: boolean; prefillText?: string }>()

const emit = defineEmits<{
  send: [message: string]
}>()

const text = ref('')
const voiceError = ref('')
const textareaEl = ref<HTMLTextAreaElement | null>(null)

watch(
  () => props.prefillText,
  (val) => {
    if (val) text.value = val
  },
  { flush: 'sync' },
)

function handleSend() {
  const msg = text.value.trim()
  if (!msg) return
  emit('send', msg)
  text.value = ''
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}

function autoResize(e: Event) {
  const el = e.target as HTMLTextAreaElement
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 150) + 'px'
}

function onTranscriptReady(transcript: string) {
  text.value = transcript
  voiceError.value = ''
  nextTick(() => textareaEl.value?.focus())
}

function onVoiceError(message: string) {
  voiceError.value = message
}

const { keyboardHeight } = useVisualViewport()
const wrapStyle = computed(() =>
  keyboardHeight.value > 0 ? { paddingBottom: `${keyboardHeight.value}px` } : {},
)
</script>

<template>
  <div :style="wrapStyle">
    <div class="chat-input-wrap">
      <textarea
        ref="textareaEl"
        v-model="text"
        class="chat-input"
        placeholder="Type in German…"
        title="Enter to send, Shift+Enter for a new line"
        rows="1"
        :disabled="disabled"
        @keydown="handleKeydown"
        @input="autoResize"
      />
      <VoiceInputButton
        v-if="voiceAvailable"
        :disabled="disabled"
        @transcript-ready="onTranscriptReady"
        @error="onVoiceError"
      />
      <button
        class="send-btn"
        :disabled="disabled || !text.trim()"
        @click="handleSend"
      >
        ➤
      </button>
    </div>
    <p v-if="voiceError" class="voice-error">{{ voiceError }}</p>
  </div>
</template>

<style scoped>
.chat-input-wrap {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  border-radius: 0;
  padding: 0.5rem;
  transition: border-color 0.2s;
}

.chat-input-wrap:focus-within {
  border-color: var(--color-primary);
}

.chat-input {
  flex: 1;
  border: none;
  outline: none;
  resize: none;
  font-family: inherit;
  font-size: 0.95rem;
  line-height: 1.5;
  max-height: 150px;
  overflow-y: auto;
  background: transparent;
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
  transition: background 0.2s;
}

.send-btn:hover:not(:disabled) {
  background: var(--color-action-hover);
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-error {
  color: #dc2626;
  font-size: 0.8rem;
  margin: 0.25rem 0 0 0.25rem;
}

@media (max-width: 480px) {
  .chat-input {
    font-size: 16px;
  }

  .send-btn {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }
}
</style>
