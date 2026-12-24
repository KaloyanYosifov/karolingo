import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSettingsStore } from '@/stores/settings'

vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPost: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiPut: vi.fn<(...args: any[]) => any>(() => Promise.resolve({})),
  apiDelete: vi.fn<(...args: any[]) => any>(() => Promise.resolve()),
  apiPersist: vi.fn<(...args: any[]) => any>(),
  apiTranscribe: vi.fn<(...args: any[]) => any>(() => Promise.resolve('')),
}))

describe('settingsStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('has sensible defaults', () => {
    const store = useSettingsStore()
    expect(store.exerciseSessionSize).toBe(10)
    expect(store.reviewRatio).toBe(0.3)
    expect(store.preferredCategories).toEqual([])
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

  it('toggleCorrections flips the flag', () => {
    const store = useSettingsStore()
    expect(store.correctionsEnabled).toBe(true)
    store.toggleCorrections()
    expect(store.correctionsEnabled).toBe(false)
    store.toggleCorrections()
    expect(store.correctionsEnabled).toBe(true)
  })
})
