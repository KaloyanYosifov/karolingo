import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { apiGet, apiPersist } from '@/services/api'
import { useSettingsStore } from '@/stores/settings'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

const mockedApiGet = vi.mocked(apiGet)
const mockedApiPersist = vi.mocked(apiPersist)

describe('settingsStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockedApiGet.mockResolvedValue({})
  })

  it('has sensible defaults', () => {
    const store = useSettingsStore()
    expect(store.exerciseSessionSize).toBe(10)
    expect(store.reviewRatio).toBe(0.3)
    expect(store.preferredCategories).toEqual([])
    expect(store.correctionsEnabled).toBe(true)
  })

  it('loadFromApi applies returned values', async () => {
    mockedApiGet.mockResolvedValue({
      exerciseSessionSize: 25,
      reviewRatio: 0.5,
      preferredCategories: ['daily-life'],
      correctionsEnabled: false,
    })
    const store = useSettingsStore()
    await store.loadFromApi()
    expect(store.exerciseSessionSize).toBe(25)
    expect(store.reviewRatio).toBe(0.5)
    expect(store.preferredCategories).toEqual(['daily-life'])
    expect(store.correctionsEnabled).toBe(false)
  })

  it('loadFromApi keeps defaults when fields are missing (nullish coalescing)', async () => {
    mockedApiGet.mockResolvedValue({})
    const store = useSettingsStore()
    await store.loadFromApi()
    expect(store.exerciseSessionSize).toBe(10)
    expect(store.reviewRatio).toBe(0.3)
    expect(store.preferredCategories).toEqual([])
    expect(store.correctionsEnabled).toBe(true)
  })

  it('loadFromApi catch branch keeps defaults on failure', async () => {
    mockedApiGet.mockRejectedValue(new Error('network'))
    const store = useSettingsStore()
    await store.loadFromApi()
    expect(store.exerciseSessionSize).toBe(10)
    expect(store.correctionsEnabled).toBe(true)
  })

  it('updateSettings updates exerciseSessionSize only', () => {
    const store = useSettingsStore()
    store.updateSettings({ exerciseSessionSize: 15 })
    expect(store.exerciseSessionSize).toBe(15)
    expect(store.reviewRatio).toBe(0.3)
    expect(store.preferredCategories).toEqual([])
  })

  it('updateSettings updates reviewRatio only', () => {
    const store = useSettingsStore()
    store.updateSettings({ reviewRatio: 0.7 })
    expect(store.reviewRatio).toBe(0.7)
    expect(store.exerciseSessionSize).toBe(10)
  })

  it('updateSettings updates preferredCategories only', () => {
    const store = useSettingsStore()
    store.updateSettings({ preferredCategories: ['travel'] })
    expect(store.preferredCategories).toEqual(['travel'])
  })

  it('updateSettings calls apiPersist with PUT and full payload', () => {
    const store = useSettingsStore()
    mockedApiPersist.mockClear()
    store.updateSettings({ exerciseSessionSize: 12 })
    expect(mockedApiPersist).toHaveBeenCalledWith(
      '/api/settings',
      {
        exerciseSessionSize: 12,
        reviewRatio: 0.3,
        preferredCategories: [],
        correctionsEnabled: true,
      },
      'PUT',
    )
  })

  it('toggleCorrections flips the flag and persists with PUT', () => {
    const store = useSettingsStore()
    mockedApiPersist.mockClear()
    expect(store.correctionsEnabled).toBe(true)
    store.toggleCorrections()
    expect(store.correctionsEnabled).toBe(false)
    expect(mockedApiPersist).toHaveBeenCalledWith(
      '/api/settings',
      { correctionsEnabled: false },
      'PUT',
    )
    store.toggleCorrections()
    expect(store.correctionsEnabled).toBe(true)
  })
})
