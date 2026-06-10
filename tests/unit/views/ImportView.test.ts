import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ImportView from '@/views/ImportView.vue'
import { useExerciseStore } from '@/stores/exercise'
import { usePhraseStore } from '@/stores/phrases'
import { extractFromUrl, extractFromText } from '@/services/extractor'
import type { ExtractTextResult } from '@/services/extractor'

vi.mock('@/services/api')
vi.mock('@/services/extractor', () => ({
  extractFromUrl: vi.fn<(...args: any[]) => any>(),
  extractFromText: vi.fn<(...args: any[]) => any>(),
}))

const mockExtractFromUrl = vi.mocked(extractFromUrl)
const mockExtractFromText = vi.mocked(extractFromText)

const result: ExtractTextResult = {
  words: [],
  sentences: [
    { english: 'I go home.', german: 'Ich gehe nach Hause.', grammarFocus: 'verb position' },
    { english: 'It is cold.', german: 'Es ist kalt.' },
  ],
  phrases: [
    {
      german: 'Na klar', literalTranslation: 'well clear', meaning: 'Of course',
      usageContext: 'agreement', category: 'reactions',
    },
    {
      german: 'Quatsch', literalTranslation: 'nonsense', meaning: 'Rubbish',
      usageContext: 'disagreement', category: 'invalid-category',
    },
  ],
}

describe('ImportView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('extracts from pasted text and renders the results', async () => {
    mockExtractFromText.mockResolvedValue(result)
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('Some German text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()

    expect(mockExtractFromText).toHaveBeenCalledWith('Some German text')
    expect(wrapper.text()).toContain('Sentences (2)')
    expect(wrapper.text()).toContain('Phrases (2)')
    expect(wrapper.text()).toContain('Ich gehe nach Hause.')
    expect(wrapper.text()).toContain('verb position')
    expect(wrapper.find('.error-banner').exists()).toBe(false)
  })

  it('chains url extraction then text extraction', async () => {
    mockExtractFromUrl.mockResolvedValue({ title: 't', content: 'page body text', excerpt: 'e' })
    mockExtractFromText.mockResolvedValue(result)
    const wrapper = mount(ImportView)

    await wrapper.findAll('.tab')[1].trigger('click') // switch to URL tab
    await wrapper.find('.url-input').setValue('https://example.com/article')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()

    expect(mockExtractFromUrl).toHaveBeenCalledWith('https://example.com/article')
    expect(mockExtractFromText).toHaveBeenCalledWith('page body text')
    expect(wrapper.text()).toContain('Sentences (2)')
  })

  it('guards against empty text input', async () => {
    const wrapper = mount(ImportView)
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()
    expect(mockExtractFromText).not.toHaveBeenCalled()
  })

  it('guards against empty url input', async () => {
    const wrapper = mount(ImportView)
    await wrapper.findAll('.tab')[1].trigger('click')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()
    expect(mockExtractFromUrl).not.toHaveBeenCalled()
  })

  it('shows an error message when extraction rejects', async () => {
    mockExtractFromText.mockRejectedValue(new Error('Extraction failed badly'))
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()
    expect(wrapper.find('.error-banner').text()).toBe('Extraction failed badly')
  })

  it('falls back to a generic message for non-Error rejections', async () => {
    mockExtractFromText.mockRejectedValue('boom')
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()
    expect(wrapper.find('.error-banner').text()).toBe('Extraction failed')
  })

  it('toggles loading state during extraction', async () => {
    let resolveFn!: (v: ExtractTextResult) => void
    mockExtractFromText.mockReturnValue(new Promise((res) => { resolveFn = res }))
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.btn-extract').text()).toBe('Extracting...')
    expect((wrapper.find('.btn-extract').element as HTMLButtonElement).disabled).toBe(true)
    resolveFn(result)
    await flushPromises()
    expect(wrapper.find('.btn-extract').text()).toBe('Extract')
  })

  it('adds a single sentence and dedupes repeated clicks', async () => {
    mockExtractFromText.mockResolvedValue(result)
    const exercise = useExerciseStore()
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()

    const addBtn = wrapper.findAll('.result-section')[0].findAll('.btn-add')[0]
    await addBtn.trigger('click')
    expect(exercise.sentences).toHaveLength(1)
    expect(addBtn.classes()).toContain('added')

    await addBtn.trigger('click') // dedupe
    expect(exercise.sentences).toHaveLength(1)
  })

  it('adds a single phrase, mapping an invalid category to "reactions"', async () => {
    mockExtractFromText.mockResolvedValue(result)
    const phraseStore = usePhraseStore()
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()

    const phraseSection = wrapper.findAll('.result-section')[1]
    const addButtons = phraseSection.findAll('.btn-add')
    await addButtons[1].trigger('click') // the invalid-category phrase
    expect(phraseStore.phrases).toHaveLength(1)
    expect(phraseStore.phrases[0].category).toBe('reactions')
  })

  it('adds all sentences and all phrases via the Add All buttons', async () => {
    mockExtractFromText.mockResolvedValue(result)
    const exercise = useExerciseStore()
    const phraseStore = usePhraseStore()
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()

    const addAllBtns = wrapper.findAll('.btn-add-all')
    await addAllBtns[0].trigger('click') // sentences
    await addAllBtns[1].trigger('click') // phrases
    expect(exercise.sentences).toHaveLength(2)
    expect(phraseStore.phrases).toHaveLength(2)
  })

  it('shows the no-results state when extraction yields nothing', async () => {
    mockExtractFromText.mockResolvedValue({ words: [], sentences: [], phrases: [] })
    const wrapper = mount(ImportView)
    await wrapper.find('.text-input').setValue('text')
    await wrapper.find('.btn-extract').trigger('click')
    await flushPromises()
    expect(wrapper.find('.no-results').exists()).toBe(true)
  })
})
