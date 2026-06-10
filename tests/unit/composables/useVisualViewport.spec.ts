import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { useVisualViewport } from '@/composables/useVisualViewport'

function createTestComponent() {
  return defineComponent({
    setup() {
      const { keyboardHeight } = useVisualViewport()
      return { keyboardHeight }
    },
    template: '<div>{{ keyboardHeight }}</div>',
  })
}

describe('useVisualViewport', () => {
  let listeners: Map<string, EventListener>
  let mockVV: { height: number; addEventListener: ReturnType<typeof vi.fn>; removeEventListener: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    listeners = new Map()
    mockVV = {
      height: 812,
      addEventListener: vi.fn<(...args: any[]) => any>((event: string, handler: EventListener) => {
        listeners.set(event, handler)
      }),
      removeEventListener: vi.fn<(...args: any[]) => any>(),
    }
    vi.stubGlobal('innerHeight', 812)
    Object.defineProperty(window, 'visualViewport', { value: mockVV, writable: true, configurable: true })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'visualViewport', { value: undefined, writable: true, configurable: true })
  })

  it('starts with keyboardHeight 0', () => {
    const wrapper = mount(createTestComponent())
    expect(wrapper.vm.keyboardHeight).toBe(0)
    wrapper.unmount()
  })

  it('updates keyboardHeight when visualViewport resizes', async () => {
    const wrapper = mount(createTestComponent())

    mockVV.height = 512
    const handler = listeners.get('resize')
    expect(handler).toBeDefined()
    handler!(new Event('resize'))

    await nextTick()
    expect(wrapper.vm.keyboardHeight).toBe(300)
    wrapper.unmount()
  })

  it('removes listener on unmount', () => {
    const wrapper = mount(createTestComponent())
    wrapper.unmount()
    expect(mockVV.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function))
  })

  it('clamps keyboardHeight to 0 when viewport is larger than innerHeight', async () => {
    const wrapper = mount(createTestComponent())

    mockVV.height = 900
    const handler = listeners.get('resize')
    handler!(new Event('resize'))

    await nextTick()
    expect(wrapper.vm.keyboardHeight).toBe(0)
    wrapper.unmount()
  })
})
