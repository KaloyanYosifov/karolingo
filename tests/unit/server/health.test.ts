import { describe, it, expect, vi, beforeEach } from 'vitest'

const { whisperAvailable } = vi.hoisted(() => ({
  whisperAvailable: vi.fn<() => boolean>(),
}))
vi.mock('../../../server/utils/whisper', () => ({ whisperAvailable }))

const { handleHealth } = await import('../../../server/routes/health')

describe('handleHealth', () => {
  beforeEach(() => whisperAvailable.mockReset())

  it('returns ok and voice true when mlx_whisper exists', async () => {
    whisperAvailable.mockReturnValue(true)
    const res = await handleHealth(new Request('http://x/api/health'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, voice: true })
  })

  it('returns voice false when mlx_whisper does not exist', async () => {
    whisperAvailable.mockReturnValue(false)
    const res = await handleHealth(new Request('http://x/api/health'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, voice: false })
  })
})
