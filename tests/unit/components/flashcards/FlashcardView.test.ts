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

describe('FlashcardView', () => {
  it('shows the card front initially', () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard } })
    expect(wrapper.text()).toContain('gehen')
    expect(wrapper.text()).not.toContain('to go')
  })

  it('click flips to show back', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard } })
    await wrapper.trigger('click')
    expect(wrapper.text()).toContain('to go')
  })

  it('review buttons appear only after flip', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard } })
    expect(wrapper.find('[data-testid="review-again"]').exists()).toBe(false)
    await wrapper.trigger('click')
    expect(wrapper.find('[data-testid="review-again"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="review-hard"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="review-good"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="review-easy"]').exists()).toBe(true)
  })

  it('clicking a review button emits "review" with quality', async () => {
    const wrapper = mount(FlashcardView, { props: { card: mockCard } })
    await wrapper.trigger('click')
    await wrapper.find('[data-testid="review-good"]').trigger('click')
    expect(wrapper.emitted('review')).toBeTruthy()
    expect((wrapper.emitted('review')![0] as any[])[0]).toBe(4)
  })
})
