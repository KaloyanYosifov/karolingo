import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { useAudioRecorder } from '@/composables/useAudioRecorder'

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = []
  ondataavailable: ((e: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  state: 'inactive' | 'recording' = 'inactive'
  mimeType = 'audio/webm'
  constructor(public stream: unknown) {
    FakeMediaRecorder.instances.push(this)
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['x'], { type: 'audio/webm' }) })
    this.onstop?.()
  }
}

const fakeStream = { getTracks: () => [{ stop: vi.fn<(...args: any[]) => any>() }] }

function stubMediaDevices(getUserMedia: () => Promise<unknown>) {
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
}

/** Mount the composable inside a throwaway component so lifecycle hooks work. */
function mountRecorder(opts: Parameters<typeof useAudioRecorder>[0]) {
  const Comp = defineComponent({
    setup() {
      return { recorder: useAudioRecorder(opts) }
    },
    template: '<div />',
  })
  const wrapper = mount(Comp)
  return { wrapper, recorder: () => (wrapper.vm as any).recorder }
}

describe('useAudioRecorder', () => {
  beforeEach(() => {
    FakeMediaRecorder.instances = []
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder as unknown as typeof MediaRecorder)
    stubMediaDevices(() => Promise.resolve(fakeStream))
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('starts recording and advances the elapsed timer', async () => {
    const { recorder } = mountRecorder({ onStop: vi.fn(), onError: vi.fn() })
    await recorder().start()
    await flushPromises()
    expect(recorder().isRecording.value).toBe(true)
    vi.advanceTimersByTime(3000)
    expect(recorder().elapsedFormatted.value).toBe('0:03')
  })

  it('delivers the recorded blob via onStop and clears recording state', async () => {
    const onStop = vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined)
    const { recorder } = mountRecorder({ onStop, onError: vi.fn() })
    await recorder().start()
    await flushPromises()
    recorder().stop()
    await flushPromises()
    expect(onStop).toHaveBeenCalledOnce()
    expect(onStop.mock.calls[0][0]).toBeInstanceOf(Blob)
    expect(recorder().isRecording.value).toBe(false)
  })

  it('auto-stops after the max duration', async () => {
    const onStop = vi.fn<(...args: any[]) => any>().mockResolvedValue(undefined)
    const { recorder } = mountRecorder({ onStop, onError: vi.fn(), maxDurationMs: 60_000 })
    await recorder().start()
    await flushPromises()
    vi.advanceTimersByTime(60_000)
    await flushPromises()
    expect(onStop).toHaveBeenCalledOnce()
  })

  it('reports a friendly error when microphone access is denied', async () => {
    stubMediaDevices(() => Promise.reject(new Error('denied')))
    const onError = vi.fn<(...args: any[]) => any>()
    const { recorder } = mountRecorder({ onStop: vi.fn(), onError })
    await recorder().start()
    await flushPromises()
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/microphone/i))
    expect(FakeMediaRecorder.instances).toHaveLength(0)
    expect(recorder().isRecording.value).toBe(false)
  })

  it('stops an in-flight recording on unmount', async () => {
    const { wrapper, recorder } = mountRecorder({ onStop: vi.fn(), onError: vi.fn() })
    await recorder().start()
    await flushPromises()
    const stopSpy = vi.spyOn(FakeMediaRecorder.instances[0], 'stop')
    wrapper.unmount()
    expect(stopSpy).toHaveBeenCalled()
  })
})
