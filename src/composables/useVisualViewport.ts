import { ref, onMounted, onUnmounted } from 'vue'

export function useVisualViewport() {
  const keyboardHeight = ref(0)

  let cleanup: (() => void) | null = null

  onMounted(() => {
    const vv = window.visualViewport
    if (!vv) return

    const onResize = () => {
      keyboardHeight.value = Math.max(0, window.innerHeight - vv.height)
    }

    vv.addEventListener('resize', onResize)
    cleanup = () => vv.removeEventListener('resize', onResize)
  })

  onUnmounted(() => {
    cleanup?.()
  })

  return { keyboardHeight }
}
