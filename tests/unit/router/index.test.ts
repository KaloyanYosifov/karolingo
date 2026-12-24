import { describe, it, expect } from 'vitest'
import router from '@/router'
import { voiceAvailable } from '@/services/capabilities'

describe('router', () => {
  it('resolves the named home route', () => {
    expect(router.resolve('/').name).toBe('home')
  })

  it('resolves the flashcard frenzy route by path', () => {
    expect(router.resolve('/flashcards/frenzy').name).toBe('flashcard-frenzy')
  })

  it('resolves the dynamic flashcard review route with its param', () => {
    const resolved = router.resolve('/flashcards/abc-123')
    expect(resolved.name).toBe('flashcard-review')
    expect(resolved.params.deckId).toBe('abc-123')
  })

  it('resolves the dynamic chat-agent route with its param', () => {
    const resolved = router.resolve('/chat/herr-streng')
    expect(resolved.name).toBe('chat-agent')
    expect(resolved.params.agentId).toBe('herr-streng')
  })

  it('exposes the full set of named routes', () => {
    const names = router.getRoutes().map((r) => r.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'home',
        'exercises',
        'results',
        'chat',
        'chat-agent',
        'flashcards',
        'flashcard-frenzy',
        'flashcard-review',
        'phrases',
        'import',
        'settings',
      ]),
    )
  })

  it('becomes ready and resolves to the matched home component', async () => {
    router.push('/')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('home')
    expect(router.currentRoute.value.matched[0]?.components?.default).toBeTruthy()
  })

  it('navigates between routes once ready', async () => {
    router.push('/')
    await router.isReady()
    await router.push('/phrases')
    expect(router.currentRoute.value.name).toBe('phrases')
    await router.push('/settings')
    expect(router.currentRoute.value.name).toBe('settings')
  })

  it('lazily loads every route component when navigated to', async () => {
    await router.isReady()
    const paths = [
      '/',
      '/exercises',
      '/exercises/results',
      '/chat',
      '/chat/herr-streng',
      '/flashcards',
      '/flashcards/frenzy',
      '/flashcards/deck-1',
      '/phrases',
      '/import',
      '/settings',
    ]
    for (const p of paths) {
      await router.push(p)
      const comp = router.currentRoute.value.matched[0]?.components?.default
      // After navigation the lazy loader has resolved into a real component definition.
      expect(comp).toBeTruthy()
      expect(typeof comp).not.toBe('function')
    }
  })

  it('redirects the voice routes to Home when voice is not available', async () => {
    await router.isReady()
    voiceAvailable.value = false
    try {
      await router.push('/settings')
      await router.push('/speaking')
      expect(router.currentRoute.value.name).toBe('home')
      await router.push('/settings')
      await router.push('/flashcards/deck-1/speak')
      expect(router.currentRoute.value.name).toBe('home')
    } finally {
      voiceAvailable.value = true
    }
  })

  it('opens the voice routes when voice is available', async () => {
    await router.isReady()
    await router.push('/speaking')
    expect(router.currentRoute.value.name).toBe('speaking')
    await router.push('/flashcards/deck-1/speak')
    expect(router.currentRoute.value.name).toBe('flashcard-speak')
  })
})
