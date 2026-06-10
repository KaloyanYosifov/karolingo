import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import PhrasesView from '@/views/PhrasesView.vue'
import { usePhraseStore } from '@/stores/phrases'
import type { ColloquialPhrase } from '@/types'

vi.mock('@/services/api')

const phrases: ColloquialPhrase[] = [
  {
    id: 'p-1', german: 'Na klar', literalTranslation: 'well clear', meaning: 'Of course',
    usageContext: 'agreement', exampleSentence: 'Na klar komme ich!', exampleTranslation: 'Of course I am coming!',
    category: 'reactions', source: 'seed',
  },
  {
    id: 'p-2', german: 'Servus', literalTranslation: 'servant', meaning: 'Hello/Bye',
    usageContext: 'greeting', exampleSentence: 'Servus, wie gehts?', exampleTranslation: 'Hi, how are you?',
    category: 'greetings', source: 'seed',
  },
]

describe('PhrasesView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function mountWithPhrases() {
    const store = usePhraseStore()
    store.loadPhrases(phrases)
    return mount(PhrasesView)
  }

  it('renders all phrases for the default "all" category', () => {
    const wrapper = mountWithPhrases()
    expect(wrapper.findAllComponents({ name: 'PhraseCard' })).toHaveLength(2)
    expect(wrapper.text()).toContain('Na klar')
    expect(wrapper.text()).toContain('Servus')
  })

  it('seeds from bundled data when the store starts empty', async () => {
    const store = usePhraseStore()
    expect(store.phrases.length).toBe(0)
    mount(PhrasesView)
    await Promise.resolve()
    expect(store.phrases.length).toBeGreaterThan(0)
  })

  it('filters by the selected category', async () => {
    const wrapper = mountWithPhrases()
    const greetingsChip = wrapper.findAll('.category-chip').find((c) => c.text() === 'Greetings')
    await greetingsChip!.trigger('click')
    const cards = wrapper.findAllComponents({ name: 'PhraseCard' })
    expect(cards).toHaveLength(1)
    expect(wrapper.text()).toContain('Servus')
    expect(wrapper.text()).not.toContain('Na klar')
  })

  it('filters by search query across german, meaning and example', async () => {
    const wrapper = mountWithPhrases()
    await wrapper.find('.search-input').setValue('of course')
    const cards = wrapper.findAllComponents({ name: 'PhraseCard' })
    expect(cards).toHaveLength(1)
    expect(wrapper.text()).toContain('Na klar')
  })

  it('shows the empty state when nothing matches', async () => {
    const wrapper = mountWithPhrases()
    await wrapper.find('.search-input').setValue('zzz-nope')
    expect(wrapper.find('.empty-state').exists()).toBe(true)
  })

  it('toggles the bookmarked-only filter and reflects store bookmarks', async () => {
    const store = usePhraseStore()
    store.loadPhrases(phrases)
    store.bookmarkPhrase('p-2')
    const wrapper = mount(PhrasesView)

    await wrapper.find('.bookmark-filter').trigger('click')
    expect(wrapper.find('.bookmark-filter').classes()).toContain('active')
    const cards = wrapper.findAllComponents({ name: 'PhraseCard' })
    expect(cards).toHaveLength(1)
    expect(wrapper.text()).toContain('Servus')
  })

  it('forwards a bookmark event from a card to the store', async () => {
    const store = usePhraseStore()
    store.loadPhrases(phrases)
    const wrapper = mount(PhrasesView)
    const card = wrapper.findComponent({ name: 'PhraseCard' })
    card.vm.$emit('bookmark', 'p-1')
    await wrapper.vm.$nextTick()
    expect(store.bookmarks.has('p-1')).toBe(true)
  })
})
