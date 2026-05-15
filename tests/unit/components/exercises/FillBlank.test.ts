import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FillBlank from '@/components/exercises/FillBlank.vue'
import type { FillBlankExercise } from '@/services/exerciseEngine'
import type { Word } from '@/types'

const mockOptions: Word[] = [
  {
    id: 'w-001', german: 'kaufe', english: 'buy', partOfSpeech: 'verb',
    exampleSentence: '', exampleTranslation: '', category: 'shopping', level: 'B1', source: 'seed',
  },
  {
    id: 'w-002', german: 'gehe', english: 'go', partOfSpeech: 'verb',
    exampleSentence: '', exampleTranslation: '', category: 'daily-life', level: 'B1', source: 'seed',
  },
  {
    id: 'w-003', german: 'sehe', english: 'see', partOfSpeech: 'verb',
    exampleSentence: '', exampleTranslation: '', category: 'daily-life', level: 'B1', source: 'seed',
  },
  {
    id: 'w-004', german: 'trinke', english: 'drink', partOfSpeech: 'verb',
    exampleSentence: '', exampleTranslation: '', category: 'daily-life', level: 'B1', source: 'seed',
  },
]

const mockExercise: FillBlankExercise = {
  sentenceWithBlank: 'Ich ___ Brot.',
  options: mockOptions,
  correctWordId: 'w-001',
  blankIndex: 1,
}

describe('FillBlank', () => {
  it('displays German sentence with blank', () => {
    const wrapper = mount(FillBlank, { props: { exercise: mockExercise } })
    expect(wrapper.text()).toContain('Ich')
    expect(wrapper.text()).toContain('Brot')
    expect(wrapper.find('[data-testid="blank"]').exists()).toBe(true)
  })

  it('shows all word options', () => {
    const wrapper = mount(FillBlank, { props: { exercise: mockExercise } })
    const options = wrapper.findAll('[data-testid="option-btn"]')
    expect(options).toHaveLength(4)
    expect(wrapper.text()).toContain('kaufe')
    expect(wrapper.text()).toContain('gehe')
  })

  it('selecting correct word emits result with correct=true', async () => {
    const wrapper = mount(FillBlank, { props: { exercise: mockExercise } })
    const correctBtn = wrapper.findAll('[data-testid="option-btn"]').find(
      (btn) => btn.text() === 'kaufe',
    )
    await correctBtn!.trigger('click')
    expect(wrapper.emitted('result')).toBeTruthy()
    expect((wrapper.emitted('result')![0] as any[])[0].correct).toBe(true)
  })

  it('selecting wrong word emits result with correct=false', async () => {
    const wrapper = mount(FillBlank, { props: { exercise: mockExercise } })
    const wrongBtn = wrapper.findAll('[data-testid="option-btn"]').find(
      (btn) => btn.text() === 'gehe',
    )
    await wrongBtn!.trigger('click')
    expect(wrapper.emitted('result')).toBeTruthy()
    expect((wrapper.emitted('result')![0] as any[])[0].correct).toBe(false)
  })

  it('options are disabled after selection', async () => {
    const wrapper = mount(FillBlank, { props: { exercise: mockExercise } })
    const btn = wrapper.findAll('[data-testid="option-btn"]')[0]
    await btn.trigger('click')
    const allDisabled = wrapper.findAll('[data-testid="option-btn"]').every(
      (b) => b.attributes('disabled') !== undefined,
    )
    expect(allDisabled).toBe(true)
  })
})
