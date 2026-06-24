import { ref, computed, onUnmounted, getCurrentInstance } from 'vue'

interface RecorderOptions {
  /** Called with the recorded audio once recording stops. */
  onStop: (blob: Blob) => void | Promise<void>
  /** Called with a user-facing message when recording can't start or fails. */
  onError: (message: string) => void
  /** Auto-stop after this many ms (default 60s). */
  maxDurationMs?: number
}

/**
 * Microphone capture via MediaRecorder: start/stop, elapsed timer, auto-stop, and
 * stream cleanup. Shared by the chat voice button and the speaking trainer.
 */
export function useAudioRecorder(options: RecorderOptions) {
  const maxDurationMs = options.maxDurationMs ?? 60_000
  const isRecording = ref(false)
  const elapsed = ref(0)

  let mediaRecorder: MediaRecorder | null = null
  let audioChunks: Blob[] = []
  let stream: MediaStream | null = null
  let elapsedInterval: ReturnType<typeof setInterval> | null = null
  let autoStopTimeout: ReturnType<typeof setTimeout> | null = null

  const elapsedFormatted = computed(() => {
    const m = Math.floor(elapsed.value / 60)
    const s = String(elapsed.value % 60).padStart(2, '0')
    return `${m}:${s}`
  })

  function clearTimers() {
    if (elapsedInterval) {
      clearInterval(elapsedInterval)
      elapsedInterval = null
    }
    if (autoStopTimeout) {
      clearTimeout(autoStopTimeout)
      autoStopTimeout = null
    }
  }

  function releaseStream() {
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      options.onError(
        'Microphone access is required. Please allow microphone access in your browser.',
      )
      return
    }

    audioChunks = []
    mediaRecorder = new MediaRecorder(stream)

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunks.push(e.data)
    }

    mediaRecorder.onstop = async () => {
      isRecording.value = false
      const mimeType = mediaRecorder?.mimeType || 'audio/webm'
      const blob = new Blob(audioChunks, { type: mimeType })
      audioChunks = []
      mediaRecorder = null
      await options.onStop(blob)
    }

    isRecording.value = true
    elapsed.value = 0
    elapsedInterval = setInterval(() => elapsed.value++, 1000)
    autoStopTimeout = setTimeout(() => stop(), maxDurationMs)

    mediaRecorder.start()
  }

  function stop() {
    clearTimers()
    mediaRecorder?.stop()
    releaseStream()
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      clearTimers()
      if (mediaRecorder?.state === 'recording') mediaRecorder.stop()
      releaseStream()
    })
  }

  return { isRecording, elapsed, elapsedFormatted, start, stop }
}
