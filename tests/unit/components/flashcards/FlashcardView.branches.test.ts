import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FlashcardView from '@/components/flashcards/FlashcardView.vue'
import type { Flashcard } from '@/types'

const mockCard: Flashcard = {
  id: 'c-001',
  front: 'gehen',
  back: 'to go',
  deckId: 'd-001',
  interval: 1,
  repetition: 1,
  efactor: 2.5,
  dueDate: new Date().toISOString(),
  sourceType: 'manual',
  createdAt: new Date().toISOString(),
}

describe('FlashcardView — uncovered branches', () => {
  it('Space key flips the card', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard }, attachTo: document.body })
    expect(wrapper.find('[data-testid="review-again"]').exists()).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="review-again"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('to go')
    wrapper.unmount()
  })

  it('flipping is idempotent (stays flipped on repeated clicks)', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard } })
    await wrapper.trigger('click')
    await wrapper.trigger('click')
    expect(wrapper.find('[data-testid="review-good"]').exists()).toBe(true)
  })

  it('non-space keys are ignored', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard }, attachTo: document.body })
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="review-again"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('maps each quality button to its SM-2 quality', async () => {
    const cases: Array<[string, number]> = [
      ['review-again', 0],
      ['review-hard', 3],
      ['review-good', 4],
      ['review-easy', 5],
    ]
    for (const [testId, quality] of cases) {
      const wrapper = mount(FlashcardView, { props: { card: mockCard } })
      await wrapper.trigger('click')
      await wrapper.find(`[data-testid="${testId}"]`).trigger('click')
      expect((wrapper.emitted('review')![0] as number[])[0]).toBe(quality)
    }
  })
})
