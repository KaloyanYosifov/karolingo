import { ref } from 'vue'
import type { CorrectionError, CorrectionPayload, CorrectionCategory } from '@/types'
import { apiPost } from '@/services/api'

interface SessionErrorEntry {
  messageTimestamp: string
  error: CorrectionError
}

const SESSION_LOG_CAP = 200

const sessionErrorLog = ref<SessionErrorEntry[]>([])

export function useCorrections() {
  function addCorrections(messageTimestamp: string, payload: CorrectionPayload) {
    for (const error of payload.errors) {
      if (sessionErrorLog.value.length >= SESSION_LOG_CAP) break
      sessionErrorLog.value.push({ messageTimestamp, error })
    }

    // Fire-and-forget persistence
    void apiPost('/api/corrections', {
      timestamp: messageTimestamp,
      messageContent: '',
      role: 'user',
      payload,
    }).catch(() => {})
  }

  function getErrorsByCategory(): Record<CorrectionCategory, SessionErrorEntry[]> {
    const result: Record<CorrectionCategory, SessionErrorEntry[]> = {
      grammar: [],
      vocabulary: [],
      'word-order': [],
      spelling: [],
    }
    for (const entry of sessionErrorLog.value) {
      result[entry.error.category]?.push(entry)
    }
    return result
  }

  function clearSession() {
    sessionErrorLog.value = []
  }

  function applyCorrection(
    content: string,
    errors: CorrectionError[],
    targetIndex: number,
  ): string {
    const error = errors[targetIndex]
    if (!error) return content
    const { startIndex, endIndex, corrected, original } = error

    // use provided offsets if they match, otherwise fall back to indexOf
    if (content.slice(startIndex, endIndex) === original) {
      return content.slice(0, startIndex) + corrected + content.slice(endIndex)
    }
    const idx = content.indexOf(original)
    if (idx === -1) return content
    return content.slice(0, idx) + corrected + content.slice(idx + original.length)
  }

  function applyAllCorrections(content: string, errors: CorrectionError[]): string {
    // sort descending by startIndex to preserve earlier offsets
    const sorted = [...errors].sort((a, b) => b.startIndex - a.startIndex)
    let result = content
    for (let i = 0; i < sorted.length; i++) {
      result = applyCorrection(result, sorted, i)
    }
    return result
  }

  return {
    sessionErrorLog,
    addCorrections,
    getErrorsByCategory,
    clearSession,
    applyCorrection,
    applyAllCorrections,
  }
}
