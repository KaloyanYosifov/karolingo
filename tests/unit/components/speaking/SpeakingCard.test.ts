import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SpeakingCard from '@/components/speaking/SpeakingCard.vue'
import type { SpeakingItem } from '@/types'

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

const item: SpeakingItem = {
  id: 's-1',
  german: 'Ich gehe nach Hause',
  english: 'I am going home',
  source: 'sentence',
}

describe('SpeakingCard', () => {
  beforeEach(() => {
    FakeMediaRecorder.instances = []
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder as unknown as typeof MediaRecorder)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve(fakeStream) } })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows the German target in shadowing mode', () => {
    const wrapper = mount(SpeakingCard, { props: { item, mode: 'shadowing' } })
    expect(wrapper.find('.german').text()).toContain('Ich gehe nach Hause')
  })

  it('hides the German in recall mode until revealed', async () => {
    const wrapper = mount(SpeakingCard, { props: { item, mode: 'recall' } })
    expect(wrapper.find('.german').classes()).toContain('hidden')
    expect(wrapper.text()).toContain('I am going home')
    await wrapper.setProps({ reveal: true })
    expect(wrapper.find('.german').classes()).not.toContain('hidden')
    expect(wrapper.find('.german').text()).toContain('Ich gehe nach Hause')
  })

  it('records and emits the captured blob', async () => {
    const wrapper = mount(SpeakingCard, { props: { item, mode: 'shadowing' } })
    await wrapper.find('.mic-btn').trigger('click') // start
    await flushPromises()
    expect(wrapper.find('.mic-btn').classes()).toContain('recording')
    await wrapper.find('.mic-btn').trigger('click') // stop
    await flushPromises()
    const events = wrapper.emitted('record')
    expect(events).toBeTruthy()
    expect(events![0][0]).toBeInstanceOf(Blob)
  })

  it('disables the mic while busy', () => {
    const wrapper = mount(SpeakingCard, { props: { item, mode: 'shadowing', busy: true } })
    expect(wrapper.find('.mic-btn').attributes('disabled')).toBeDefined()
  })
})
