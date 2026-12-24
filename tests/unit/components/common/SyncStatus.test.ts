import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import SyncStatus from '@/components/common/SyncStatus.vue'
import { syncStatus } from '@/services/stateSync'

describe('SyncStatus', () => {
  beforeEach(() => {
    syncStatus.failed = false
    syncStatus.conflict = false
    syncStatus.restored = false
  })

  it('shows nothing when the state is saved', () => {
    const wrapper = mount(SyncStatus)
    expect(wrapper.text()).toBe('')
  })

  it('shows the not-saved message when a save failed', () => {
    syncStatus.failed = true
    const wrapper = mount(SyncStatus)
    expect(wrapper.text()).toContain('Not saved. The app will try again.')
  })

  it('shows the conflict message with a close button that clears it', async () => {
    syncStatus.conflict = true
    const wrapper = mount(SyncStatus)
    expect(wrapper.text()).toContain('Another device saved newer progress. Repeat your last changes.')

    await wrapper.find('button').trigger('click')

    expect(syncStatus.conflict).toBe(false)
    expect(wrapper.text()).toBe('')
  })
  it('tells where the old copy is after a server restore', async () => {
    syncStatus.restored = true
    const wrapper = mount(SyncStatus)
    expect(wrapper.text()).toContain('The server data was restored.')

    await wrapper.find('button').trigger('click')

    expect(syncStatus.restored).toBe(false)
  })
})
