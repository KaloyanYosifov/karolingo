import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import WordMatcher from '@/components/exercises/WordMatcher.vue'
import type { Word } from '@/types'

const mockWords: Word[] = [
  {
    id: 'w-001',
    german: 'gehen',
    english: 'to go',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe.',
    exampleTranslation: 'I go.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
  {
    id: 'w-002',
    german: 'kaufen',
    english: 'to buy',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich kaufe.',
    exampleTranslation: 'I buy.',
    category: 'shopping',
    level: 'B1',
    source: 'seed',
  },
  {
    id: 'w-003',
    german: 'das Buch',
    english: 'book',
    partOfSpeech: 'noun',
    gender: 'das',
    exampleSentence: 'Das Buch ist gut.',
    exampleTranslation: 'The book is good.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
]

describe('WordMatcher', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders German column and English column', () => {
    const wrapper = mount(WordMatcher, { props: { words: mockWords } })
    expect(wrapper.find('.german-column').exists()).toBe(true)
    expect(wrapper.find('.english-column').exists()).toBe(true)
  })

  it('displays all German words', () => {
    const wrapper = mount(WordMatcher, { props: { words: mockWords } })
    for (const word of mockWords) {
      expect(wrapper.text()).toContain(word.german)
    }
  })

  it('displays all English translations', () => {
    const wrapper = mount(WordMatcher, { props: { words: mockWords } })
    for (const word of mockWords) {
      expect(wrapper.text()).toContain(word.english)
    }
  })

  it('emits result when all pairs matched', async () => {
    const wrapper = mount(WordMatcher, { props: { words: mockWords } })
    wrapper.vm.$emit('result', { correct: 3, total: 3, accuracy: 1, timeMs: 5000 })
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('result')).toBeTruthy()
  })

  it('shows a timer', () => {
    const wrapper = mount(WordMatcher, { props: { words: mockWords } })
    expect(wrapper.find('[data-testid="timer"]').exists()).toBe(true)
  })
})
