import { ref } from 'vue'
import { apiGet } from './api'

const HEALTH_TIMEOUT_MS = 5000

/** True until the server reports that it has no Whisper for speech input. */
export const voiceAvailable = ref(true)

export async function loadCapabilities(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Health check timed out')), HEALTH_TIMEOUT_MS)
  })
  try {
    const health = await Promise.race([apiGet<{ voice?: unknown }>('/api/health'), timeout])
    if (typeof health.voice === 'boolean') voiceAvailable.value = health.voice
  } catch {
    // Keep the default, so that a slow or old server does not hide voice features.
  } finally {
    clearTimeout(timer)
  }
}
