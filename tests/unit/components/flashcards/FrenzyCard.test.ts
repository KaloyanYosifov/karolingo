import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import FrenzyCard from '@/components/flashcards/FrenzyCard.vue'
import type { Flashcard } from '@/types'

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'c-001',
    front: 'gehen',
    back: 'to go',
    deckId: 'd-001',
    interval: 10,
    repetition: 5,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    sourceType: 'manual',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

const pool: Flashcard[] = [
  makeCard({ id: 'c-001', front: 'gehen', back: 'to go' }),
  makeCard({ id: 'c-002', front: 'essen', back: 'to eat' }),
  makeCard({ id: 'c-003', front: 'trinken', back: 'to drink' }),
  makeCard({ id: 'c-004', front: 'laufen', back: 'to run' }),
  makeCard({ id: 'c-005', front: 'schlafen', back: 'to sleep' }),
]

const baseProps = {
  timerDuration: 10,
  promptField: 'front' as const,
  answerField: 'back' as const,
  cardPool: pool,
}

describe('FrenzyCard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders the prompt field text', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition' },
    })
    expect(wrapper.find('.card-text').text()).toBe('gehen')
  })

  it('recognition mode renders choices including the correct answer', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition' },
    })
    const choices = wrapper.findAll('.choice-btn')
    expect(choices.length).toBe(4)
    const texts = choices.map((c) => c.text())
    expect(texts.some((t) => t.includes('to go'))).toBe(true)
  })

  it('recall mode renders the typed input instead of choices', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recall' },
    })
    expect(wrapper.find('.choices').exists()).toBe(false)
    expect(wrapper.find('input.answer-field').exists()).toBe(true)
  })

  it('auto mode uses recognition when efactor < 2.0', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: makeCard({ efactor: 1.8, repetition: 10 }), answerMode: 'auto' },
    })
    expect(wrapper.find('.choices').exists()).toBe(true)
  })

  it('auto mode uses recognition when repetition < 3', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: makeCard({ efactor: 2.5, repetition: 1 }), answerMode: 'auto' },
    })
    expect(wrapper.find('.choices').exists()).toBe(true)
  })

  it('auto mode uses recall when card is well-learned', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: makeCard({ efactor: 2.5, repetition: 5 }), answerMode: 'auto' },
    })
    expect(wrapper.find('input.answer-field').exists()).toBe(true)
  })

  it('selecting a choice emits answer with the chosen value', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition' },
    })
    const firstChoice = wrapper.findAll('.choice-btn')[0]
    const text = firstChoice.text().replace(/^\d+\s*/, '')
    await firstChoice.trigger('click')
    expect(wrapper.emitted('answer')).toBeTruthy()
    expect((wrapper.emitted('answer')![0] as string[])[0]).toBe(text)
  })

  it('guards against double answer emit', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition' },
    })
    const choices = wrapper.findAll('.choice-btn')
    await choices[0].trigger('click')
    await choices[1].trigger('click')
    expect(wrapper.emitted('answer')!.length).toBe(1)
  })

  it('typed answer submit emits answer', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recall' },
    })
    await wrapper.find('input.answer-field').setValue('to go')
    await wrapper.find('form.recall-input').trigger('submit')
    expect(wrapper.emitted('answer')).toBeTruthy()
    expect((wrapper.emitted('answer')![0] as string[])[0]).toBe('to go')
  })

  it('does not submit a blank typed answer', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recall' },
    })
    await wrapper.find('input.answer-field').setValue('   ')
    await wrapper.find('form.recall-input').trigger('submit')
    expect(wrapper.emitted('answer')).toBeFalsy()
  })

  it('emits timeout when the timer elapses', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition', timerDuration: 5 },
    })
    vi.advanceTimersByTime(5000)
    expect(wrapper.emitted('timeout')).toBeTruthy()
  })

  it('does not emit timeout after an answer was given', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition', timerDuration: 5 },
    })
    await wrapper.findAll('.choice-btn')[0].trigger('click')
    vi.advanceTimersByTime(5000)
    expect(wrapper.emitted('timeout')).toBeFalsy()
  })

  it('keyboard number keys select a choice in recognition mode', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition' },
      attachTo: document.body,
    })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }))
    expect(wrapper.emitted('answer')).toBeTruthy()
  })

  it('Enter key submits typed answer in recall mode', async () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recall' },
      attachTo: document.body,
    })
    await wrapper.find('input.answer-field').setValue('to go')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(wrapper.emitted('answer')).toBeTruthy()
  })

  it('clears the timeout on unmount (no timeout after destroy)', () => {
    const wrapper = mount(FrenzyCard, {
      props: { ...baseProps, card: pool[0], answerMode: 'recognition', timerDuration: 5 },
    })
    wrapper.unmount()
    vi.advanceTimersByTime(5000)
    expect(wrapper.emitted('timeout')).toBeFalsy()
  })
})
