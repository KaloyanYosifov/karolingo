import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import WordLookupModal from '@/components/chat/WordLookupModal.vue'
import type { DictMeaning } from '@/services/dictionary'

const meanings: DictMeaning[] = [
  { german: 'das Haus', english: 'house' },
  { german: 'Haus', english: 'home' },
]

function factory(props: Partial<Record<string, unknown>> = {}) {
  return mount(WordLookupModal, {
    props: {
      term: 'Haus',
      mode: 'dictionary',
      content: '',
      loading: false,
      added: false,
      meanings: [],
      sourceUrl: '',
      dictLoading: false,
      ...props,
    },
    attachTo: document.body,
  })
}

describe('WordLookupModal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders the term and dictionary badge', () => {
    factory({ mode: 'dictionary' })
    expect(document.body.textContent).toContain('Haus')
    expect(document.body.textContent).toContain('Dictionary')
  })

  it('renders the Ask AI badge in ai mode', () => {
    factory({ mode: 'ai' })
    expect(document.body.textContent).toContain('Ask AI')
  })

  it('shows dict.cc loading state while loading and no meanings', () => {
    factory({ mode: 'dictionary', dictLoading: true, meanings: [] })
    expect(document.body.textContent).toContain('Looking up dict.cc')
  })

  it('renders the meanings list when present', () => {
    factory({ mode: 'dictionary', meanings })
    const items = document.body.querySelectorAll('.meaning')
    expect(items).toHaveLength(2)
    expect(document.body.textContent).toContain('das Haus')
    expect(document.body.textContent).toContain('house')
  })

  it('shows empty state when dictionary returned nothing', () => {
    factory({ mode: 'dictionary', meanings: [], dictLoading: false })
    expect(document.body.textContent).toContain('No dict.cc entry found')
  })

  it('renders a source link when sourceUrl is set', () => {
    factory({ mode: 'dictionary', sourceUrl: 'https://dict.cc/?s=Haus' })
    const link = document.body.querySelector('.dict-link') as HTMLAnchorElement
    expect(link).toBeTruthy()
    expect(link.href).toContain('dict.cc')
  })

  it('shows streaming content with a cursor while loading', () => {
    factory({ mode: 'ai', loading: true, content: 'Eine Erklär' })
    expect(document.body.textContent).toContain('Eine Erklär')
    expect(document.body.querySelector('.lookup-cursor')).toBeTruthy()
  })

  it('shows a loading label when ai mode is loading with no content', () => {
    factory({ mode: 'ai', loading: true, content: '' })
    expect(document.body.textContent).toContain('Looking up')
  })

  it('emits close on backdrop click and on the close button', async () => {
    const wrapper = factory()
    ;(document.body.querySelector('.lookup-backdrop') as HTMLElement).click()
    ;(document.body.querySelector('.lookup-close') as HTMLButtonElement).click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toHaveLength(2)
  })

  it('does not close when clicking inside the modal body', async () => {
    const wrapper = factory()
    ;(document.body.querySelector('.lookup-modal') as HTMLElement).click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('disables add-to-deck when there is no content and no meanings', () => {
    factory({ content: '', meanings: [] })
    const btn = document.body.querySelector('.add-deck-btn') as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })

  it('enables add-to-deck and emits when meanings are present', () => {
    const wrapper = factory({ mode: 'dictionary', meanings })
    const btn = document.body.querySelector('.add-deck-btn') as HTMLButtonElement
    expect(btn.disabled).toBe(false)
    btn.click()
    expect(wrapper.emitted('add-to-deck')).toBeTruthy()
  })

  it('shows the added state and disables the button when added', () => {
    factory({ added: true, meanings })
    const btn = document.body.querySelector('.add-deck-btn') as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    expect(document.body.textContent).toContain('Added to deck')
  })
})
