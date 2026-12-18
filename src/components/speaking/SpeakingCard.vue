<script setup lang="ts">
import { computed } from 'vue'
import type { SpeakingItem } from '@/types'
import { useAudioRecorder } from '@/composables/useAudioRecorder'
import { useSpeechSynthesis } from '@/composables/useSpeechSynthesis'

const props = defineProps<{
  item: SpeakingItem
  mode: 'shadowing' | 'recall'
  /** Disable the mic while a previous attempt is being scored. */
  busy?: boolean
  /** In recall mode, reveal the German target (after an attempt). */
  reveal?: boolean
}>()

const emit = defineEmits<{
  record: [blob: Blob]
  error: [message: string]
}>()

const recorder = useAudioRecorder({
  onError: (message) => emit('error', message),
  onStop: (blob) => emit('record', blob),
})

const speech = useSpeechSynthesis()

const showGerman = computed(() => props.mode === 'shadowing' || !!props.reveal)
// Only offer the model audio when the German text is visible to read along with.
const canListen = computed(() => speech.supported.value && showGerman.value)

function listen() {
  speech.speak(props.item.german)
}

const micLabel = computed(() => (recorder.isRecording.value ? 'Stop recording' : 'Start recording'))

function toggle() {
  if (props.busy) return
  if (recorder.isRecording.value) recorder.stop()
  else void recorder.start()
}
</script>

<template>
  <div class="speaking-card">
    <p class="prompt-label">{{ mode === 'recall' ? 'Say it in German' : 'Read aloud' }}</p>

    <p v-if="item.english" class="english">{{ item.english }}</p>

    <p v-if="showGerman" class="german">{{ item.german }}</p>
    <p v-else class="german hidden" aria-hidden="true">· · ·</p>

    <button v-if="canListen" class="listen-btn" aria-label="Hear a model pronunciation" @click="listen">
      🔊 Listen
    </button>

    <button
      class="mic-btn"
      :class="{ recording: recorder.isRecording.value }"
      :disabled="busy"
      :aria-label="micLabel"
      @click="toggle"
    >
      <span aria-hidden="true">🎤</span>
      <span
        v-if="recorder.isRecording.value"
        class="elapsed"
        aria-live="polite"
        role="status"
      >{{ recorder.elapsedFormatted.value }}</span>
      <span v-else class="mic-text">{{ busy ? 'Scoring…' : 'Tap & read aloud' }}</span>
    </button>
  </div>
</template>

<style scoped>
.speaking-card {
  background: var(--color-surface);
  border: var(--border-w) solid var(--ink);
  box-shadow: var(--shadow-offset);
  padding: 2rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
}

.prompt-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
}

.english {
  font-size: 1rem;
  color: var(--color-text-muted);
}

.german {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--color-ink);
}

.german.hidden {
  letter-spacing: 0.3em;
  color: #bbb;
}

.listen-btn {
  background: var(--color-primary-soft);
  border: 1px solid var(--color-border);
  padding: 0.4rem 1rem;
  cursor: pointer;
  font-size: 0.9rem;
}

.listen-btn:hover {
  background: var(--color-primary);
  color: white;
}

.mic-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  background: var(--color-surface);
  border: 2px solid var(--color-primary);
  color: var(--color-primary);
  font-weight: 600;
  cursor: pointer;
}

.mic-btn:hover:not(:disabled) {
  background: var(--color-primary-soft);
}

.mic-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mic-btn.recording {
  background: #fee2e2;
  border-color: #f87171;
  color: #dc2626;
  animation: pulse 1s infinite;
}

.elapsed {
  font-weight: 700;
  min-width: 2.5rem;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>
