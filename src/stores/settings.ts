import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { UserSettings } from '@/types'
import { apiGet, apiPersist } from '@/services/api'

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const exerciseSessionSize = ref<number>(10)
    const reviewRatio = ref<number>(0.3)
    const preferredCategories = ref<string[]>([])
    const correctionsEnabled = ref<boolean>(true)

    async function loadFromApi() {
      try {
        const data = await apiGet<any>('/api/settings')
        exerciseSessionSize.value = data.exerciseSessionSize ?? exerciseSessionSize.value
        reviewRatio.value = data.reviewRatio ?? reviewRatio.value
        preferredCategories.value = data.preferredCategories ?? preferredCategories.value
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

      apiPersist('/api/settings', {
        exerciseSessionSize: exerciseSessionSize.value,
        reviewRatio: reviewRatio.value,
        preferredCategories: preferredCategories.value,
        correctionsEnabled: correctionsEnabled.value,
      }, 'PUT')
    }

    function toggleCorrections() {
      correctionsEnabled.value = !correctionsEnabled.value
      apiPersist('/api/settings', { correctionsEnabled: correctionsEnabled.value }, 'PUT')
    }

    // Hydrate from API on store init
    void loadFromApi()

    return {
      exerciseSessionSize,
      reviewRatio,
      preferredCategories,
      correctionsEnabled,
      updateSettings,
      toggleCorrections,
      loadFromApi,
    }
  },
  { persist: true },
)
