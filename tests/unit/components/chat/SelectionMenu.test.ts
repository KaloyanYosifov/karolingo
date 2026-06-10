import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import SelectionMenu from '@/components/chat/SelectionMenu.vue'

function factory(props: Partial<{ x: number; y: number; canDictionary: boolean }> = {}) {
  return mount(SelectionMenu, {
    props: { x: 50, y: 60, canDictionary: true, ...props },
    attachTo: document.body,
  })
}

describe('SelectionMenu', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders both buttons when dictionary is allowed', () => {
    factory({ canDictionary: true })
    const items = document.body.querySelectorAll('.menu-item')
    expect(items).toHaveLength(2)
    expect(document.body.textContent).toContain('Dictionary')
    expect(document.body.textContent).toContain('Ask AI')
  })

  it('hides the dictionary button when canDictionary is false', () => {
    factory({ canDictionary: false })
    const items = document.body.querySelectorAll('.menu-item')
    expect(items).toHaveLength(1)
    expect(document.body.textContent).not.toContain('Dictionary')
  })

  it('positions the menu using clamped x/y coordinates', () => {
    factory({ x: 50, y: 60 })
    const el = document.body.querySelector('.selection-menu') as HTMLElement
    expect(el.style.left).toBe('50px')
    expect(el.style.top).toBe('60px')
  })

  it('clamps coordinates so the menu stays inside the viewport', () => {
    factory({ x: 99999, y: 99999 })
    const el = document.body.querySelector('.selection-menu') as HTMLElement
    expect(parseInt(el.style.left)).toBeLessThan(99999)
    expect(parseInt(el.style.top)).toBeLessThan(99999)
  })

  it('emits dictionary and ask-ai on the respective buttons', async () => {
    const wrapper = factory({ canDictionary: true })
    const buttons = document.body.querySelectorAll('.menu-item')
    ;(buttons[0] as HTMLButtonElement).click()
    ;(buttons[1] as HTMLButtonElement).click()
    expect(wrapper.emitted('dictionary')).toBeTruthy()
    expect(wrapper.emitted('ask-ai')).toBeTruthy()
  })

  it('emits close on a document click outside the menu', () => {
    const wrapper = factory()
    document.dispatchEvent(new MouseEvent('click'))
    expect(wrapper.emitted('close')).toBeTruthy()
  })

  it('removes its document listeners on unmount', () => {
    const wrapper = factory()
    wrapper.unmount()
    // After unmount the close listener should be gone — no new close emits.
    document.dispatchEvent(new MouseEvent('click'))
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})
