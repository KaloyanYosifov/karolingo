import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FrenzyResults from '@/components/flashcards/FrenzyResults.vue'
import type { FrenzySession, FrenzyCardResult, Flashcard } from '@/types'

function makeCard(id: string, front: string, back: string): Flashcard {
  return {
    id,
    front,
    back,
    deckId: 'd-001',
    interval: 0,
    repetition: 0,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    sourceType: 'manual',
    createdAt: new Date().toISOString(),
  }
}

function result(overrides: Partial<FrenzyCardResult> = {}): FrenzyCardResult {
  return {
    cardId: 'c-001',
    userAnswer: 'wrong',
    correctAnswer: 'to go',
    isCorrect: false,
    responseTimeMs: 1000,
    timedOut: false,
    pointsEarned: 0,
    quality: 0,
    ...overrides,
  }
}

function makeSession(overrides: Partial<FrenzySession> = {}): FrenzySession {
  return {
    id: 'frenzy-1',
    deckIds: ['d-001'],
    cardOrder: ['c-001', 'c-002'],
    currentIndex: 2,
    results: [
      result({ cardId: 'c-001', isCorrect: true, correctAnswer: 'to go' }),
      result({ cardId: 'c-002', isCorrect: false, correctAnswer: 'to eat' }),
    ],
    score: 300,
    streak: 0,
    bestStreak: 3,
    comboMultiplier: 1,
    settings: {
      timerDuration: 10,
      answerMode: 'auto',
      direction: 'front-to-back',
      sessionSize: 20,
      selectedDeckIds: [],
    },
    status: 'completed',
    startedAt: new Date('2026-06-10T10:00:00Z').toISOString(),
    completedAt: new Date('2026-06-10T10:01:30Z').toISOString(),
    ...overrides,
  }
}

describe('FrenzyResults', () => {
  it('renders nothing when session is null', () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: null, incorrectCards: [] },
    })
    expect(wrapper.find('.frenzy-results').exists()).toBe(false)
  })

  it('renders score, accuracy, best streak, card count and time', () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: [] },
    })
    const text = wrapper.text()
    expect(text).toContain('300') // score
    expect(text).toContain('50%') // 1/2 correct
    expect(text).toContain('3') // best streak
    expect(wrapper.text()).toContain('1:30') // time elapsed
  })

  it('uses Date.now for time elapsed when completedAt is null', () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession({ completedAt: null }), incorrectCards: [] },
    })
    // Just verify a time string of form m:ss renders without throwing.
    expect(wrapper.find('.stats-grid').text()).toMatch(/\d+:\d{2}/)
  })

  it('accuracy is 0 when there are no results', () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession({ results: [] }), incorrectCards: [] },
    })
    expect(wrapper.text()).toContain('0%')
  })

  it('emits done when Done clicked', async () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: [] },
    })
    await wrapper.find('.btn-done').trigger('click')
    expect(wrapper.emitted('done')).toBeTruthy()
  })

  it('does not show review-mistakes button when there are no incorrect cards', () => {
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: [] },
    })
    expect(wrapper.find('.btn-review').exists()).toBe(false)
  })

  it('shows mistakes list with wrong answer rendering', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-002', userAnswer: 'to drink', correctAnswer: 'to eat' }), card: makeCard('c-002', 'essen', 'to eat') },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    expect(wrapper.find('.mistake-list').exists()).toBe(true)
    expect(wrapper.text()).toContain('essen')
    expect(wrapper.text()).toContain('to eat')
    expect(wrapper.text()).toContain('You said:')
    expect(wrapper.text()).toContain('to drink')
  })

  it('renders timed-out mistakes distinctly', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-002', userAnswer: '', timedOut: true, correctAnswer: 'to eat' }), card: makeCard('c-002', 'essen', 'to eat') },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    expect(wrapper.find('.timed-out').exists()).toBe(true)
    expect(wrapper.text()).toContain('Timed out')
  })

  it('falls back to cardId when card is null', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-999', userAnswer: 'x', correctAnswer: 'y' }), card: null },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    expect(wrapper.find('.mistake-front').text()).toBe('c-999')
  })

  it('back-to-results button returns from mistakes view', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-002' }), card: makeCard('c-002', 'essen', 'to eat') },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    await wrapper.find('.btn-back-review').trigger('click')
    expect(wrapper.find('.stats-grid').exists()).toBe(true)
  })

  it('dismissing all mistakes auto-returns to results', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-002' }), card: makeCard('c-002', 'essen', 'to eat') },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    await wrapper.find('.btn-got-it').trigger('click')
    // showMistakes flips back to false -> stats grid visible again
    expect(wrapper.find('.stats-grid').exists()).toBe(true)
  })

  it('dismissing one of several mistakes keeps remaining visible', async () => {
    const incorrect = [
      { ...result({ cardId: 'c-002' }), card: makeCard('c-002', 'essen', 'to eat') },
      { ...result({ cardId: 'c-003' }), card: makeCard('c-003', 'trinken', 'to drink') },
    ]
    const wrapper = mount(FrenzyResults, {
      props: { session: makeSession(), incorrectCards: incorrect },
    })
    await wrapper.find('.btn-review').trigger('click')
    expect(wrapper.findAll('.mistake-card').length).toBe(2)
    await wrapper.findAll('.btn-got-it')[0].trigger('click')
    expect(wrapper.findAll('.mistake-card').length).toBe(1)
  })
})
