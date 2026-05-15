import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ChatMessage from '@/components/chat/ChatMessage.vue'
import type { MessageWithCorrections } from '@/types'

const userMessage: MessageWithCorrections = {
  role: 'user',
  content: 'Hallo! Wie geht es dir?',
  timestamp: new Date().toISOString(),
}

const assistantMessage: MessageWithCorrections = {
  role: 'assistant',
  content: 'Guten Tag! Es geht mir gut, danke.',
  timestamp: new Date().toISOString(),
}

describe('ChatMessage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders user message with right alignment', () => {
    const wrapper = mount(ChatMessage, { props: { message: userMessage } })
    expect(wrapper.html()).toContain('Hallo! Wie geht es dir?')
    expect(wrapper.find('.message-user').exists()).toBe(true)
  })

  it('renders assistant message with left alignment', () => {
    const wrapper = mount(ChatMessage, { props: { message: assistantMessage } })
    expect(wrapper.html()).toContain('Guten Tag! Es geht mir gut, danke.')
    expect(wrapper.find('.message-assistant').exists()).toBe(true)
  })

  it('displays timestamp', () => {
    const wrapper = mount(ChatMessage, { props: { message: userMessage } })
    expect(wrapper.find('.message-time').exists()).toBe(true)
  })

  it('renders assistant messages with markdown support', () => {
    const markdownMessage: MessageWithCorrections = {
      role: 'assistant',
      content: '**Korrektur**: Du hast gesagt "Ich gehe zu Schule".',
      timestamp: new Date().toISOString(),
    }
    const wrapper = mount(ChatMessage, { props: { message: markdownMessage } })
    expect(wrapper.html()).toContain('Korrektur')
  })

  it('renders error highlights when corrections are resolved with errors', () => {
    const msgWithErrors: MessageWithCorrections = {
      role: 'user',
      content: 'Ich habe ein Hunger.',
      timestamp: new Date().toISOString(),
      correctionsStatus: 'resolved',
      corrections: {
        errors: [
          {
            original: 'ein Hunger',
            corrected: 'einen Hunger',
            explanation: 'Masculine accusative.',
            category: 'grammar',
            startIndex: 8,
            endIndex: 18,
          },
        ],
        hasErrors: true,
        overallFeedback: 'Almost!',
      },
    }
    const wrapper = mount(ChatMessage, { props: { message: msgWithErrors } })
    expect(wrapper.find('.error-span').exists()).toBe(true)
  })

  it('renders no-errors badge when corrections are resolved with no errors', () => {
    const msgNoErrors: MessageWithCorrections = {
      role: 'user',
      content: 'Ich lerne Deutsch.',
      timestamp: new Date().toISOString(),
      correctionsStatus: 'resolved',
      corrections: {
        errors: [],
        hasErrors: false,
        overallFeedback: 'Perfekt!',
      },
    }
    const wrapper = mount(ChatMessage, { props: { message: msgNoErrors } })
    expect(wrapper.find('.no-errors-badge').exists()).toBe(true)
  })

  it('renders corrected label for messages with [Corrected] prefix', () => {
    const correctedMsg: MessageWithCorrections = {
      role: 'user',
      content: '[Corrected] Ich habe einen Hunger.',
      timestamp: new Date().toISOString(),
      correctionsStatus: 'resolved',
      corrections: { errors: [], hasErrors: false, overallFeedback: '' },
    }
    const wrapper = mount(ChatMessage, { props: { message: correctedMsg } })
    expect(wrapper.find('.corrected-label').exists()).toBe(true)
    expect(wrapper.text()).toContain('Corrected')
  })
})
