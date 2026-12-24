import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { UserSettings } from '@/types'

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const exerciseSessionSize = ref<number>(10)
    const reviewRatio = ref<number>(0.3)
    const preferredCategories = ref<string[]>([])
    const correctionsEnabled = ref<boolean>(true)
    const pronunciationTipsEnabled = ref<boolean>(true)

    function updateSettings(settings: Partial<UserSettings>) {
      if (settings.exerciseSessionSize !== undefined)
        exerciseSessionSize.value = settings.exerciseSessionSize
      if (settings.reviewRatio !== undefined) reviewRatio.value = settings.reviewRatio
      if (settings.preferredCategories !== undefined)
        preferredCategories.value = settings.preferredCategories
    }

    function toggleCorrections() {
      correctionsEnabled.value = !correctionsEnabled.value
    }

    function togglePronunciationTips() {
      pronunciationTipsEnabled.value = !pronunciationTipsEnabled.value
    }

    return {
      exerciseSessionSize,
      reviewRatio,
      preferredCategories,
      correctionsEnabled,
      pronunciationTipsEnabled,
      updateSettings,
      toggleCorrections,
      togglePronunciationTips,
    }
  },
  { persist: true },
)
