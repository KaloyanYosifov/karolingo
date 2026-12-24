import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { apiGet } from '@/services/api'
import { loadCapabilities, voiceAvailable } from '@/services/capabilities'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(path: string) => Promise<unknown>>(),
}))

const mockGet = vi.mocked(apiGet)

describe('loadCapabilities', () => {
  beforeEach(() => {
    voiceAvailable.value = true
    mockGet.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('defaults voiceAvailable to true', () => {
    expect(voiceAvailable.value).toBe(true)
  })

  it('sets voiceAvailable from the voice value of /api/health', async () => {
    mockGet.mockResolvedValue({ ok: true, voice: false })
    await loadCapabilities()
    expect(mockGet).toHaveBeenCalledWith('/api/health')
    expect(voiceAvailable.value).toBe(false)

    mockGet.mockResolvedValue({ ok: true, voice: true })
    await loadCapabilities()
    expect(voiceAvailable.value).toBe(true)
  })

  it('keeps true when the request fails', async () => {
    mockGet.mockRejectedValue(new Error('down'))
    await loadCapabilities()
    expect(voiceAvailable.value).toBe(true)
  })

  it('keeps true when the request takes more than 5 seconds', async () => {
    vi.useFakeTimers()
    mockGet.mockReturnValue(
      new Promise((resolve) => setTimeout(() => resolve({ ok: true, voice: false }), 6000)),
    )
    const done = loadCapabilities()
    await vi.advanceTimersByTimeAsync(5000)
    await done
    expect(voiceAvailable.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    expect(voiceAvailable.value).toBe(true)
  })
})
