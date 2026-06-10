import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { flushPromises } from '@vue/test-utils'
import VoiceInputButton from '@/components/chat/VoiceInputButton.vue'
import { apiTranscribe } from '@/services/api'

vi.mock('@/services/api', () => ({
  apiTranscribe: vi.fn<(...args: any[]) => any>(),
}))

const mockApiTranscribe = vi.mocked(apiTranscribe)

// Minimal MediaRecorder stub whose start/stop we drive manually.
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

function stubMediaDevices(getUserMedia: () => Promise<unknown>) {
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia },
  })
}

const fakeStream = {
  getTracks: () => [{ stop: vi.fn<(...args: any[]) => any>() }],
}

describe('VoiceInputButton', () => {
  beforeEach(() => {
    FakeMediaRecorder.instances = []
    mockApiTranscribe.mockReset()
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder as unknown as typeof MediaRecorder)
    stubMediaDevices(() => Promise.resolve(fakeStream))
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('renders the mic idle state', () => {
    const wrapper = mount(VoiceInputButton)
    expect(wrapper.find('.mic-btn').attributes('aria-label')).toBe('Start recording')
    expect(wrapper.text()).toContain('🎤')
  })

  it('does nothing when disabled', async () => {
    const wrapper = mount(VoiceInputButton, { props: { disabled: true } })
    await wrapper.find('.mic-btn').trigger('click')
    expect(FakeMediaRecorder.instances).toHaveLength(0)
  })

  it('starts recording and shows elapsed time', async () => {
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()
    expect(wrapper.find('.mic-btn').classes()).toContain('recording')
    expect(wrapper.find('.mic-btn').attributes('aria-label')).toBe('Stop recording')
    // advance the elapsed timer
    vi.advanceTimersByTime(3000)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.elapsed').text()).toBe('0:03')
  })

  it('stops recording, transcribes and emits transcript-ready', async () => {
    mockApiTranscribe.mockResolvedValue('Hallo Welt')
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()

    await wrapper.find('.mic-btn').trigger('click') // stop
    await flushPromises()

    expect(mockApiTranscribe).toHaveBeenCalledOnce()
    expect(wrapper.emitted('transcript-ready')).toEqual([['Hallo Welt']])
    expect(wrapper.find('.mic-btn').attributes('aria-label')).toBe('Start recording')
  })

  it('emits error when transcription fails', async () => {
    mockApiTranscribe.mockRejectedValue(new Error('boom'))
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()

    const errs = wrapper.emitted('error')
    expect(errs).toBeTruthy()
    expect(errs![0][0]).toMatch(/transcribe/i)
  })

  it('emits error when microphone access is denied', async () => {
    stubMediaDevices(() => Promise.reject(new Error('denied')))
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()
    const errs = wrapper.emitted('error')
    expect(errs).toBeTruthy()
    expect(errs![0][0]).toMatch(/[Mm]icrophone/)
    expect(FakeMediaRecorder.instances).toHaveLength(0)
  })

  it('auto-stops recording after 60 seconds', async () => {
    mockApiTranscribe.mockResolvedValue('auto')
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()
    vi.advanceTimersByTime(60_000)
    await flushPromises()
    expect(wrapper.emitted('transcript-ready')).toEqual([['auto']])
  })

  it('stops an in-flight recording on unmount', async () => {
    const wrapper = mount(VoiceInputButton)
    await wrapper.find('.mic-btn').trigger('click')
    await flushPromises()
    const recorder = FakeMediaRecorder.instances[0]
    const stopSpy = vi.spyOn(recorder, 'stop')
    wrapper.unmount()
    expect(stopSpy).toHaveBeenCalled()
  })
})
