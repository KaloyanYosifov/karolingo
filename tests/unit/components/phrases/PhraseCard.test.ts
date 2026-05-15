import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PhraseCard from '@/components/phrases/PhraseCard.vue'
import type { ColloquialPhrase } from '@/types'

const mockPhrase: ColloquialPhrase = {
  id: 'p-001',
  german: 'Na ja',
  literalTranslation: 'Well yes',
  meaning: 'Well... / So-so (expressing mild agreement or resignation)',
  usageContext: 'Used to express mild agreement in casual speech',
  exampleSentence: 'Na ja, das war nicht so schlimm.',
  exampleTranslation: "Well, it wasn't that bad.",
  category: 'reactions',
  source: 'seed',
}

describe('PhraseCard', () => {
  it('displays German phrase and category tag', () => {
    const wrapper = mount(PhraseCard, { props: { phrase: mockPhrase } })
    expect(wrapper.text()).toContain('Na ja')
    expect(wrapper.text()).toContain('reactions')
  })

  it('does not show details before expansion', () => {
    const wrapper = mount(PhraseCard, { props: { phrase: mockPhrase } })
    expect(wrapper.text()).not.toContain('Well yes')
    expect(wrapper.text()).not.toContain(mockPhrase.usageContext)
  })

  it('click expands to show literal translation, meaning, usage context, and example', async () => {
    const wrapper = mount(PhraseCard, { props: { phrase: mockPhrase } })
    await wrapper.trigger('click')
    expect(wrapper.text()).toContain('Well yes')
    expect(wrapper.text()).toContain(mockPhrase.meaning)
    expect(wrapper.text()).toContain(mockPhrase.usageContext)
    expect(wrapper.text()).toContain(mockPhrase.exampleSentence)
    expect(wrapper.text()).toContain(mockPhrase.exampleTranslation)
  })

  it('click again collapses', async () => {
    const wrapper = mount(PhraseCard, { props: { phrase: mockPhrase } })
    await wrapper.trigger('click')
    await wrapper.trigger('click')
    expect(wrapper.text()).not.toContain('Well yes')
  })

  it('emits bookmark event when bookmark button clicked', async () => {
    const wrapper = mount(PhraseCard, { props: { phrase: mockPhrase } })
    const bookmarkBtn = wrapper.find('[data-testid="bookmark-btn"]')
    await bookmarkBtn.trigger('click')
    expect(wrapper.emitted('bookmark')).toBeTruthy()
    expect(wrapper.emitted('bookmark')![0]).toEqual([mockPhrase.id])
  })
})
