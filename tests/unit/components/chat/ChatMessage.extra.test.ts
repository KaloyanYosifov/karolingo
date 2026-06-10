import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ChatMessage from '@/components/chat/ChatMessage.vue'
import ErrorHighlight from '@/components/corrections/ErrorHighlight.vue'
import { useChatStore } from '@/stores/chat'
import type { MessageWithCorrections } from '@/types'

vi.mock('@/services/api')

const baseTs = new Date().toISOString()

const withErrors: MessageWithCorrections = {
  role: 'user',
  content: 'Ich habe ein Hunger und ich bin müde.',
  timestamp: baseTs,
  correctionsStatus: 'resolved',
  corrections: {
    hasErrors: true,
    overallFeedback: 'Fast richtig!',
    errors: [
      { original: 'ein Hunger', corrected: 'einen Hunger', explanation: 'Accusative.', category: 'grammar', startIndex: 8, endIndex: 18 },
      { original: 'müde', corrected: 'erschöpft', explanation: 'Stronger word.', category: 'vocabulary', startIndex: 30, endIndex: 34 },
    ],
  },
}

describe('ChatMessage (extra branches)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders the pending dot while corrections are pending', () => {
    const msg: MessageWithCorrections = {
      role: 'user',
      content: 'Ich lerne.',
      timestamp: baseTs,
      correctionsStatus: 'pending',
    }
    const wrapper = mount(ChatMessage, { props: { message: msg } })
    expect(wrapper.find('.corrections-loading').exists()).toBe(true)
  })

  it('renders a plain user message for failed corrections', () => {
    const msg: MessageWithCorrections = {
      role: 'user',
      content: 'Ich lerne.',
      timestamp: baseTs,
      correctionsStatus: 'failed',
    }
    const wrapper = mount(ChatMessage, { props: { message: msg } })
    expect(wrapper.text()).toContain('Ich lerne.')
    expect(wrapper.find('.corrections-loading').exists()).toBe(false)
    expect(wrapper.find('.error-span').exists()).toBe(false)
  })

  it('shows overall feedback and an apply-all button when >1 error', () => {
    const wrapper = mount(ChatMessage, { props: { message: withErrors } })
    expect(wrapper.find('.overall-feedback').text()).toContain('Fast richtig!')
    expect(wrapper.find('.apply-all-btn').exists()).toBe(true)
  })

  it('hides the apply-all button when there is a single error', () => {
    const single: MessageWithCorrections = {
      ...withErrors,
      corrections: { ...withErrors.corrections!, errors: [withErrors.corrections!.errors[0]] },
    }
    const wrapper = mount(ChatMessage, { props: { message: single } })
    expect(wrapper.find('.apply-all-btn').exists()).toBe(false)
  })

  it('emits ask-why with a German question when the child requests it', () => {
    const wrapper = mount(ChatMessage, { props: { message: withErrors } })
    const eh = wrapper.findComponent(ErrorHighlight)
    eh.vm.$emit('ask-why', withErrors.corrections!.errors[0])
    const asked = wrapper.emitted('ask-why')
    expect(asked).toBeTruthy()
    expect(asked![0][0]).toContain('ein Hunger')
  })

  it('applies a single correction through the store using the provided agentId', () => {
    const store = useChatStore()
    const spy = vi.spyOn(store, 'insertCorrectedMessage')
    const wrapper = mount(ChatMessage, { props: { message: withErrors, agentId: 'herr-streng' } })
    wrapper.findComponent(ErrorHighlight).vm.$emit('apply-one', 0)
    expect(spy).toHaveBeenCalledOnce()
    expect(spy.mock.calls[0][0]).toBe('herr-streng')
    expect(spy.mock.calls[0][1]).toContain('einen Hunger')
  })

  it('applies all corrections via the apply-all button', async () => {
    const store = useChatStore()
    const spy = vi.spyOn(store, 'insertCorrectedMessage')
    const wrapper = mount(ChatMessage, { props: { message: withErrors, agentId: 'herr-streng' } })
    await wrapper.find('.apply-all-btn').trigger('click')
    expect(spy).toHaveBeenCalledOnce()
    expect(spy.mock.calls[0][1]).toContain('einen Hunger')
  })

  it('falls back to the active agent id when no agentId prop is given', () => {
    const store = useChatStore()
    store.switchAgent('herr-streng')
    const spy = vi.spyOn(store, 'insertCorrectedMessage')
    const wrapper = mount(ChatMessage, { props: { message: withErrors } })
    wrapper.findComponent(ErrorHighlight).vm.$emit('apply-all')
    expect(spy.mock.calls[0][0]).toBe(store.activeAgentId)
  })

  it('emits lookup for a meaningful selection inside an assistant message', () => {
    const assistant: MessageWithCorrections = {
      role: 'assistant',
      content: 'Das Haus ist schön.',
      timestamp: baseTs,
    }
    const wrapper = mount(ChatMessage, { props: { message: assistant } })
    const content = wrapper.find('.message-content')
    const el = content.element as HTMLElement
    const range = { commonAncestorContainer: el }
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'Haus.',
      rangeCount: 1,
      getRangeAt: () => range,
    } as unknown as Selection)

    content.trigger('contextmenu', { clientX: 12, clientY: 34 })
    const lookup = wrapper.emitted('lookup')
    expect(lookup).toBeTruthy()
    // surrounding punctuation stripped
    expect((lookup![0][0] as { text: string }).text).toBe('Haus')
    vi.restoreAllMocks()
  })

  it('does not emit lookup when nothing meaningful is selected', () => {
    const assistant: MessageWithCorrections = { role: 'assistant', content: 'Hallo', timestamp: baseTs }
    const wrapper = mount(ChatMessage, { props: { message: assistant } })
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => '   ',
      rangeCount: 0,
      getRangeAt: () => ({}),
    } as unknown as Selection)
    wrapper.find('.message-content').trigger('contextmenu', { clientX: 1, clientY: 1 })
    expect(wrapper.emitted('lookup')).toBeUndefined()
    vi.restoreAllMocks()
  })
})
