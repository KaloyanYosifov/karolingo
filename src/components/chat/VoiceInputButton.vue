<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { apiTranscribe } from '@/services/api'

const props = defineProps<{ disabled?: boolean }>()

const emit = defineEmits<{
  'transcript-ready': [text: string]
  'error': [message: string]
}>()

type VoiceState = 'idle' | 'recording' | 'transcribing'
const state = ref<VoiceState>('idle')
const elapsed = ref(0)

let mediaRecorder: MediaRecorder | null = null
let audioChunks: Blob[] = []
let stream: MediaStream | null = null
let elapsedInterval: ReturnType<typeof setInterval> | null = null
let autoStopTimeout: ReturnType<typeof setTimeout> | null = null

const ariaLabel = computed(() => {
  if (state.value === 'recording') return 'Stop recording'
  if (state.value === 'transcribing') return 'Transcribing…'
  return 'Start recording'
})

const elapsedFormatted = computed(() => {
  const m = Math.floor(elapsed.value / 60)
  const s = String(elapsed.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function clearTimers() {
  if (elapsedInterval) { clearInterval(elapsedInterval); elapsedInterval = null }
  if (autoStopTimeout) { clearTimeout(autoStopTimeout); autoStopTimeout = null }
}

function releaseStream() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
}

async function startRecording() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    emit('error', 'Microphone access is required. Please allow microphone access in your browser.')
    return
  }

  audioChunks = []
  mediaRecorder = new MediaRecorder(stream)

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) audioChunks.push(e.data)
  }

  mediaRecorder.onstop = async () => {
    state.value = 'transcribing'
    const mimeType = mediaRecorder?.mimeType || 'audio/webm'
    const blob = new Blob(audioChunks, { type: mimeType })
    audioChunks = []
    mediaRecorder = null
    try {
      const text = await apiTranscribe(blob, 'de')
      emit('transcript-ready', text)
    } catch {
      emit('error', 'Could not transcribe audio. Please try again.')
    } finally {
      state.value = 'idle'
    }
  }

  state.value = 'recording'
  elapsed.value = 0
  elapsedInterval = setInterval(() => elapsed.value++, 1000)
  autoStopTimeout = setTimeout(() => stopRecording(), 60_000)

  mediaRecorder.start()
}

function stopRecording() {
  clearTimers()
  mediaRecorder?.stop()
  releaseStream()
}

async function handleClick() {
  if (props.disabled || state.value === 'transcribing') return
  if (state.value === 'idle') {
    await startRecording()
  } else {
    stopRecording()
  }
}

onUnmounted(() => {
  clearTimers()
  if (mediaRecorder?.state === 'recording') mediaRecorder.stop()
  releaseStream()
})
</script>

<template>
  <button
    class="mic-btn"
    :class="{ recording: state === 'recording', transcribing: state === 'transcribing', 'is-disabled': disabled || state === 'transcribing' }"
    :disabled="disabled || state === 'transcribing'"
    :aria-label="ariaLabel"
    @click="handleClick"
  >
    <span v-if="state === 'transcribing'" class="spinner" aria-hidden="true" />
    <span v-else aria-hidden="true">🎤</span>
    <span
      v-if="state === 'recording'"
      class="elapsed"
      aria-live="polite"
      role="status"
    >{{ elapsedFormatted }}</span>
  </button>
</template>

<style scoped>
.mic-btn {
  background: white;
  border: 1px solid var(--color-border);
  border-radius: 0;
  height: 36px;
  min-width: 36px;
  padding: 0 0.4rem;
  cursor: pointer;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  flex-shrink: 0;
  transition: background 0.2s, border-color 0.2s;
}

.mic-btn:hover:not(:disabled) {
  background: #f5f5f5;
}

.mic-btn.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mic-btn.recording {
  background: #fee2e2;
  border-color: #f87171;
  animation: pulse 1s infinite;
}

.elapsed {
  font-size: 0.7rem;
  font-weight: 600;
  color: #dc2626;
  min-width: 2rem;
  text-align: center;
}

.spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid var(--color-primary);
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
