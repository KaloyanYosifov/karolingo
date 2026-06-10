import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import FrenzyProgress from '@/components/flashcards/FrenzyProgress.vue'

describe('FrenzyProgress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders progress bar width based on currentIndex / total', () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 2, total: 8, score: 0, streak: 0, comboMultiplier: 1 },
    })
    const fill = wrapper.find('.progress-fill')
    expect(fill.attributes('style')).toContain('width: 25%')
    expect(wrapper.find('.progress-text').text()).toBe('2 / 8')
  })

  it('progress is 0 when total is 0', () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 0, total: 0, score: 0, streak: 0, comboMultiplier: 1 },
    })
    expect(wrapper.find('.progress-fill').attributes('style')).toContain('width: 0%')
  })

  it('shows score and streak values', () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 1, total: 4, score: 250, streak: 3, comboMultiplier: 1 },
    })
    expect(wrapper.find('.stat.score .stat-value').text()).toBe('250')
    expect(wrapper.find('.stat.streak .stat-value').text()).toBe('3')
  })

  it('hides combo badge when multiplier is 1, shows it otherwise', async () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 1, total: 4, score: 0, streak: 0, comboMultiplier: 1 },
    })
    expect(wrapper.find('.combo-badge').exists()).toBe(false)
    await wrapper.setProps({ comboMultiplier: 2 })
    expect(wrapper.find('.combo-badge').exists()).toBe(true)
    expect(wrapper.find('.combo-badge').text()).toBe('2x')
  })

  it('pulses combo badge when multiplier increases then clears after timeout', async () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 1, total: 4, score: 0, streak: 0, comboMultiplier: 1 },
    })
    await wrapper.setProps({ comboMultiplier: 2 })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.combo-badge').classes()).toContain('pulse')
    vi.advanceTimersByTime(600)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.combo-badge').classes()).not.toContain('pulse')
  })

  it('shows milestone text at streak 3, 5 and 10 then clears', async () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 1, total: 4, score: 0, streak: 0, comboMultiplier: 1 },
    })
    await wrapper.setProps({ streak: 3 })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.milestone-overlay').text()).toContain('On Fire!')

    await wrapper.setProps({ streak: 5 })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.milestone-overlay').text()).toContain('Unstoppable!')

    await wrapper.setProps({ streak: 10 })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.milestone-overlay').text()).toContain('Legendary!')

    vi.advanceTimersByTime(1500)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.milestone-overlay').exists()).toBe(false)
  })

  it('does not set milestone text for non-milestone streaks', async () => {
    const wrapper = mount(FrenzyProgress, {
      props: { currentIndex: 1, total: 4, score: 0, streak: 0, comboMultiplier: 1 },
    })
    await wrapper.setProps({ streak: 4 })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.milestone-overlay').exists()).toBe(false)
  })
})
