import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import WordTile from '@/components/common/WordTile.vue'
import type { Word } from '@/types'

const mockWord: Word = {
  id: 'w-001',
  german: 'gehen',
  english: 'to go',
  partOfSpeech: 'verb',
  exampleSentence: 'Ich gehe ins Kino.',
  exampleTranslation: 'I go to the cinema.',
  category: 'daily-life',
  level: 'B1',
  source: 'seed',
}

describe('WordTile', () => {
  it('displays the German word', () => {
    const wrapper = mount(WordTile, { props: { word: mockWord } })
    expect(wrapper.text()).toContain('gehen')
  })

  it('emits click event when clicked', async () => {
    const wrapper = mount(WordTile, { props: { word: mockWord } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toBeTruthy()
    expect(wrapper.emitted('click')![0]).toEqual([mockWord])
  })

  it('shows tooltip with English meaning on hover', async () => {
    const wrapper = mount(WordTile, { props: { word: mockWord } })
    await wrapper.trigger('mouseenter')
    expect(wrapper.html()).toContain('to go')
  })

  it('shows part of speech in tooltip', async () => {
    const wrapper = mount(WordTile, { props: { word: mockWord } })
    await wrapper.trigger('mouseenter')
    expect(wrapper.html()).toContain('verb')
  })

  it('shows gender for nouns', async () => {
    const nounWord: Word = {
      ...mockWord,
      id: 'w-002',
      german: 'das Buch',
      english: 'book',
      partOfSpeech: 'noun',
      gender: 'das',
    }
    const wrapper = mount(WordTile, { props: { word: nounWord } })
    await wrapper.trigger('mouseenter')
    expect(wrapper.html()).toContain('das')
  })

  it('applies selected class when selected prop is true', () => {
    const wrapper = mount(WordTile, { props: { word: mockWord, selected: true } })
    expect(wrapper.classes()).toContain('selected')
  })

  it('applies disabled class when disabled prop is true', () => {
    const wrapper = mount(WordTile, { props: { word: mockWord, disabled: true } })
    expect(wrapper.classes()).toContain('disabled')
  })
})
