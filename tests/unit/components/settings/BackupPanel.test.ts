import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import BackupPanel from '@/components/settings/BackupPanel.vue'
import { mapSetSerializer } from '@/stores/persistSerializer'
import { replaceState, saveNow } from '@/services/stateSync'
import { apiGet } from '@/services/api'

vi.mock('@/services/stateSync', () => ({
  replaceState: vi.fn<(key: string, raw: string) => Promise<void>>(() => Promise.resolve()),
  saveNow: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}))
vi.mock('@/services/api', () => ({
  apiGet: vi.fn<(path: string) => Promise<unknown>>(),
}))

const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:backup')
const revokeObjectURL = vi.fn<(url: string) => void>()

function storeCards() {
  const cards = [
    { id: 'a', interval: 0, repetition: 0, dueDate: '2026-12-01T10:00:00.000Z' },
    { id: 'b', interval: 6, repetition: 2, dueDate: '2026-12-20T10:00:00.000Z' },
  ]
  localStorage.setItem(
    'flashcard',
    mapSetSerializer.serialize({ cards: new Map(cards.map((c) => [c.id, c])) }),
  )
}

describe('BackupPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('shows the counts and the last review of this browser', () => {
    storeCards()
    const text = mount(BackupPanel).get('[data-testid="backup-summary"]').text()
    expect(text).toContain('2 cards')
    expect(text).toContain('1 reviewed')
    expect(text).toContain(new Date('2026-12-14T10:00:00.000Z').toLocaleString())
  })

  it('shows zero counts when this browser has no cards', () => {
    const text = mount(BackupPanel).get('[data-testid="backup-summary"]').text()
    expect(text).toContain('0 cards')
    expect(text).toContain('no reviews')
  })

  it('downloads the backup as a dated JSON file', async () => {
    storeCards()
    let fileName = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      fileName = this.download
    })

    await mount(BackupPanel).get('[data-testid="export-backup"]').trigger('click')

    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(createObjectURL.mock.calls[0]![0].type).toBe('application/json')
    expect(fileName).toMatch(/^german-b1-backup-\d{4}-\d{2}-\d{2}\.json$/)
  })

  it('offers the copy from before a server restore only when there is one', async () => {
    storeCards()
    expect(mount(BackupPanel).find('[data-testid="export-before-restore"]').exists()).toBe(false)

    localStorage.setItem('before-restore:flashcard', '{"cards":{"old":{}}}')
    localStorage.setItem('settings', '{"reviewRatio":0.3}')
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await mount(BackupPanel).get('[data-testid="export-before-restore"]').trigger('click')

    const { states } = JSON.parse(await createObjectURL.mock.calls[0]![0].text())
    expect(states).toEqual({
      flashcard: '{"cards":{"old":{}}}',
      settings: '{"reviewRatio":0.3}',
    })
  })

  describe('import', () => {
    const fileCards = [
      { id: 'x', interval: 3, repetition: 1, dueDate: '2026-12-20T10:00:00.000Z' },
      { id: 'y', interval: 0, repetition: 0, dueDate: '2026-12-01T10:00:00.000Z' },
      { id: 'z', interval: 1, repetition: 0, dueDate: '2026-12-22T10:00:00.000Z' },
    ]
    const flashcardRaw = mapSetSerializer.serialize({
      decks: new Map(),
      cards: new Map(fileCards.map((c) => [c.id, c])),
      seededVersion: 2,
    })
    const backup = {
      app: 'german-b1',
      format: 1,
      exportedAt: '2026-12-24T10:00:00.000Z',
      origin: 'http://localhost:5173',
      states: { flashcard: flashcardRaw, settings: '{"reviewRatio":0.3}' },
    }

    async function chooseFile(wrapper: VueWrapper, text: string) {
      const input = wrapper.get('[data-testid="import-file"]')
      const file = new File([text], 'backup.json', { type: 'application/json' })
      Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
      await input.trigger('change')
      await flushPromises()
    }

    it('shows the summary of the file and changes nothing before the click', async () => {
      const wrapper = mount(BackupPanel)
      await chooseFile(wrapper, JSON.stringify(backup))

      const text = wrapper.get('[data-testid="import-summary"]').text()
      expect(text).toContain('3 cards')
      expect(text).toContain('2 reviewed')
      expect(text).toContain(new Date('2026-12-21T10:00:00.000Z').toLocaleString())
      expect(wrapper.text()).toContain(
        'The import replaces the cards, chats, bookmarks and settings on all devices.',
      )
      expect(replaceState).not.toHaveBeenCalled()
      expect(saveNow).not.toHaveBeenCalled()
    })

    it('replaces each state, saves, and shows the reviewed counts of the file and the server', async () => {
      vi.mocked(apiGet).mockResolvedValue({ data: flashcardRaw, rev: 'r7' })
      const wrapper = mount(BackupPanel)
      await chooseFile(wrapper, JSON.stringify(backup))

      await wrapper.get('[data-testid="import-backup"]').trigger('click')
      await flushPromises()

      expect(vi.mocked(replaceState).mock.calls).toEqual([
        ['flashcard', flashcardRaw],
        ['settings', '{"reviewRatio":0.3}'],
      ])
      const lastReplace = Math.max(...vi.mocked(replaceState).mock.invocationCallOrder)
      expect(vi.mocked(saveNow).mock.invocationCallOrder[0]).toBeGreaterThan(lastReplace)
      expect(apiGet).toHaveBeenCalledWith('/api/state/flashcard')
      const result = wrapper.get('[data-testid="import-result"]')
      expect(result.text()).toContain('2 reviewed cards in the file and 2 on the server')
      expect(result.classes()).not.toContain('error')
    })

    it('shows an error when the server has a different reviewed count', async () => {
      const serverRaw = mapSetSerializer.serialize({ cards: new Map([['x', fileCards[0]]]) })
      vi.mocked(apiGet).mockResolvedValue({ data: serverRaw, rev: 'r7' })
      const wrapper = mount(BackupPanel)
      await chooseFile(wrapper, JSON.stringify(backup))

      await wrapper.get('[data-testid="import-backup"]').trigger('click')
      await flushPromises()

      const result = wrapper.get('[data-testid="import-result"]')
      expect(result.classes()).toContain('error')
      expect(result.text()).toContain('2 reviewed cards in the file and 1 on the server')
      expect(result.text()).not.toContain('Imported')
    })

    it('shows an error when the save fails', async () => {
      vi.mocked(saveNow).mockRejectedValueOnce(new Error('Not saved'))
      const wrapper = mount(BackupPanel)
      await chooseFile(wrapper, JSON.stringify(backup))

      await wrapper.get('[data-testid="import-backup"]').trigger('click')
      await flushPromises()

      const result = wrapper.get('[data-testid="import-result"]')
      expect(result.classes()).toContain('error')
      expect(result.text()).toContain('not saved')
      expect(apiGet).not.toHaveBeenCalled()
    })

    it('shows the parse error of a bad file', async () => {
      const wrapper = mount(BackupPanel)
      await chooseFile(wrapper, 'not json')

      expect(wrapper.get('[data-testid="import-result"]').text()).toContain(
        'The file is not a JSON file.',
      )
      expect(wrapper.find('[data-testid="import-backup"]').exists()).toBe(false)
    })
  })
})
