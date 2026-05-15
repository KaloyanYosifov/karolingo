import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SentenceBuilder from '@/components/exercises/SentenceBuilder.vue'
import type { Word, Sentence } from '@/types'

const mockWords: Word[] = [
  {
    id: 'w-001',
    german: 'gehen',
    english: 'to go',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe ins Kino.',
    exampleTranslation: 'I go to the cinema.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
  {
    id: 'w-002',
    german: 'kaufen',
    english: 'to buy',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich kaufe ein Buch.',
    exampleTranslation: 'I buy a book.',
    category: 'shopping',
    level: 'B1',
    source: 'seed',
  },
]

const mockSentence: Sentence = {
  id: 's-001',
  english: 'I go to the cinema.',
  german: 'Ich gehe ins Kino.',
  words: ['w-001'],
  distractors: ['w-002'],
  category: 'daily-life',
  difficulty: 2,
  source: 'seed',
}

describe('SentenceBuilder', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('displays the English prompt sentence', () => {
    const wrapper = mount(SentenceBuilder, {
      props: { sentence: mockSentence, words: mockWords },
    })
    expect(wrapper.text()).toContain('I go to the cinema.')
  })

  it('renders word tiles for all words and distractors', () => {
    const wrapper = mount(SentenceBuilder, {
      props: { sentence: mockSentence, words: mockWords },
    })
    const tiles = wrapper.findAll('[data-testid="word-tile"]')
    expect(tiles.length).toBeGreaterThan(0)
  })

  it('has a submit button', () => {
    const wrapper = mount(SentenceBuilder, {
      props: { sentence: mockSentence, words: mockWords },
    })
    expect(wrapper.find('[data-testid="submit-btn"]').exists()).toBe(true)
  })

  it('emits result when submitted after arranging a tile', async () => {
    const wrapper = mount(SentenceBuilder, {
      props: { sentence: mockSentence, words: mockWords },
    })
    // Click a word tile from the pool to arrange it
    const tile = wrapper.find('[data-testid="word-tile"]')
    await tile.trigger('click')
    // Now submit
    const submitBtn = wrapper.find('[data-testid="submit-btn"]')
    await submitBtn.trigger('click')
    expect(wrapper.emitted('result')).toBeTruthy()
  })

  it('shows hint button', () => {
    const wrapper = mount(SentenceBuilder, {
      props: { sentence: mockSentence, words: mockWords },
    })
    expect(wrapper.find('[data-testid="hint-btn"]').exists()).toBe(true)
  })
})
