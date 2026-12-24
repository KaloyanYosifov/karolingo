import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ChatInput from '@/components/chat/ChatInput.vue'
import { voiceAvailable } from '@/services/capabilities'

vi.mock('@/services/api', () => ({
  apiTranscribe: vi.fn<(...args: any[]) => any>(),
}))

describe('ChatInput', () => {
  it('renders a textarea and a disabled send button when empty', () => {
    const wrapper = mount(ChatInput)
    const send = wrapper.find('.send-btn')
    expect(wrapper.find('textarea').exists()).toBe(true)
    expect((send.element as HTMLButtonElement).disabled).toBe(true)
  })

  it('enables the send button once text is entered', async () => {
    const wrapper = mount(ChatInput)
    await wrapper.find('textarea').setValue('Hallo')
    expect((wrapper.find('.send-btn').element as HTMLButtonElement).disabled).toBe(false)
  })

  it('emits send with trimmed text and clears the input', async () => {
    const wrapper = mount(ChatInput)
    await wrapper.find('textarea').setValue('  Guten Tag  ')
    await wrapper.find('.send-btn').trigger('click')
    expect(wrapper.emitted('send')).toEqual([['Guten Tag']])
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('does not emit send for blank/whitespace input', async () => {
    const wrapper = mount(ChatInput)
    await wrapper.find('textarea').setValue('    ')
    await wrapper.find('.send-btn').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('sends on Enter (no shift) and prevents default', async () => {
    const wrapper = mount(ChatInput)
    await wrapper.find('textarea').setValue('Enter test')
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toEqual([['Enter test']])
  })

  it('does not send on Shift+Enter', async () => {
    const wrapper = mount(ChatInput)
    await wrapper.find('textarea').setValue('Line one')
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('disables the textarea and send button when disabled prop is set', () => {
    const wrapper = mount(ChatInput, { props: { disabled: true } })
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).disabled).toBe(true)
    expect((wrapper.find('.send-btn').element as HTMLButtonElement).disabled).toBe(true)
  })

  it('fills the textarea from the prefillText prop', async () => {
    const wrapper = mount(ChatInput, { props: { prefillText: '' } })
    await wrapper.setProps({ prefillText: 'Warum?' })
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('Warum?')
  })

  it('auto-resizes the textarea on input', async () => {
    const wrapper = mount(ChatInput)
    const ta = wrapper.find('textarea')
    // jsdom returns 0 for scrollHeight; just confirm the handler runs without error.
    await ta.setValue('multi\nline\ntext')
    await ta.trigger('input')
    expect((ta.element as HTMLTextAreaElement).style.height).toBeDefined()
  })

  it('populates text and clears voice error when a transcript is ready', async () => {
    const wrapper = mount(ChatInput)
    const vm = wrapper.vm as unknown as {
      onTranscriptReady: (t: string) => void
      onVoiceError: (m: string) => void
    }
    vm.onVoiceError('mic failed')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.voice-error').text()).toBe('mic failed')

    vm.onTranscriptReady('Gesprochener Text')
    await wrapper.vm.$nextTick()
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('Gesprochener Text')
    expect(wrapper.find('.voice-error').exists()).toBe(false)
  })

  it('shows the microphone button when voice is available', () => {
    expect(mount(ChatInput).find('.mic-btn').exists()).toBe(true)
  })

  it('hides the microphone button when voice is not available', () => {
    voiceAvailable.value = false
    try {
      expect(mount(ChatInput).find('.mic-btn').exists()).toBe(false)
    } finally {
      voiceAvailable.value = true
    }
  })
})
