import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { UserSettings } from '@/types'
import { apiGet, apiPut } from '@/services/api'

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const exerciseSessionSize = ref<number>(10)
    const reviewRatio = ref<number>(0.3)
    const preferredCategories = ref<string[]>([])
    const activeAgentId = ref<string>('herr-streng')
    const correctionsEnabled = ref<boolean>(true)

    async function loadFromApi() {
      try {
        const data = await apiGet<any>('/api/settings')
        exerciseSessionSize.value = data.exerciseSessionSize ?? exerciseSessionSize.value
        reviewRatio.value = data.reviewRatio ?? reviewRatio.value
        preferredCategories.value = data.preferredCategories ?? preferredCategories.value
        activeAgentId.value = data.activeAgentId ?? activeAgentId.value
        correctionsEnabled.value = data.correctionsEnabled ?? correctionsEnabled.value
      } catch {
        // API not available — fall back to persisted state
      }
    }

    function updateSettings(settings: Partial<UserSettings>) {
      if (settings.exerciseSessionSize !== undefined)
        exerciseSessionSize.value = settings.exerciseSessionSize
      if (settings.reviewRatio !== undefined) reviewRatio.value = settings.reviewRatio
      if (settings.preferredCategories !== undefined)
        preferredCategories.value = settings.preferredCategories
      if (settings.activeAgentId !== undefined) activeAgentId.value = settings.activeAgentId

      void apiPut('/api/settings', {
        exerciseSessionSize: exerciseSessionSize.value,
        reviewRatio: reviewRatio.value,
        preferredCategories: preferredCategories.value,
        activeAgentId: activeAgentId.value,
        correctionsEnabled: correctionsEnabled.value,
      }).catch(() => {})
    }

    function toggleCorrections() {
      correctionsEnabled.value = !correctionsEnabled.value
      void apiPut('/api/settings', { correctionsEnabled: correctionsEnabled.value }).catch(() => {})
    }

    // Hydrate from API on store init
    void loadFromApi()

    return {
      exerciseSessionSize,
      reviewRatio,
      preferredCategories,
      activeAgentId,
      correctionsEnabled,
      updateSettings,
      toggleCorrections,
      loadFromApi,
    }
  },
  { persist: true },
)
