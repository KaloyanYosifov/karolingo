import { describe, it, expect } from 'vitest'
import { mapSetSerializer, reviveMapsAndSets } from '@/stores/persistSerializer'

describe('mapSetSerializer', () => {
  it('round-trips a top-level Map', () => {
    const value = { m: new Map([['a', 1], ['b', 2]]) }
    const json = mapSetSerializer.serialize(value)
    const back = mapSetSerializer.deserialize(json) as { m: Map<string, number> }
    expect(back.m).toBeInstanceOf(Map)
    expect(back.m.get('a')).toBe(1)
    expect(back.m.get('b')).toBe(2)
  })

  it('round-trips a top-level Set', () => {
    const value = { s: new Set(['x', 'y']) }
    const json = mapSetSerializer.serialize(value)
    const back = mapSetSerializer.deserialize(json) as { s: Set<string> }
    expect(back.s).toBeInstanceOf(Set)
    expect([...back.s].sort()).toEqual(['x', 'y'])
  })

  it('round-trips nested Maps and Sets', () => {
    const value = {
      outer: new Map<string, unknown>([
        ['inner', new Set([1, 2, 3])],
        ['deep', new Map([['k', 'v']])],
      ]),
    }
    const json = mapSetSerializer.serialize(value)
    const back = mapSetSerializer.deserialize(json) as {
      outer: Map<string, unknown>
    }
    expect(back.outer).toBeInstanceOf(Map)
    const inner = back.outer.get('inner') as Set<number>
    expect(inner).toBeInstanceOf(Set)
    expect([...inner]).toEqual([1, 2, 3])
    const deep = back.outer.get('deep') as Map<string, string>
    expect(deep).toBeInstanceOf(Map)
    expect(deep.get('k')).toBe('v')
  })

  it('leaves plain values untouched', () => {
    const value = { n: 42, str: 'hello', arr: [1, 2], obj: { a: true }, nil: null }
    const json = mapSetSerializer.serialize(value)
    const back = mapSetSerializer.deserialize(json)
    expect(back).toEqual(value)
  })
})

describe('reviveMapsAndSets', () => {
  it('coerces plain objects into Maps for map keys', () => {
    const store: Record<string, unknown> = { decks: { a: 1, b: 2 } }
    reviveMapsAndSets(store, { maps: ['decks'] })
    expect(store.decks).toBeInstanceOf(Map)
    expect((store.decks as Map<string, number>).get('a')).toBe(1)
  })

  it('coerces arrays into Sets for set keys', () => {
    const store: Record<string, unknown> = { bookmarks: ['x', 'y'] }
    reviveMapsAndSets(store, { sets: ['bookmarks'] })
    expect(store.bookmarks).toBeInstanceOf(Set)
    expect([...(store.bookmarks as Set<string>)]).toEqual(['x', 'y'])
  })

  it('leaves an existing Map alone', () => {
    const real = new Map([['k', 'v']])
    const store: Record<string, unknown> = { decks: real }
    reviveMapsAndSets(store, { maps: ['decks'] })
    expect(store.decks).toBe(real)
  })

  it('leaves an existing Set alone', () => {
    const real = new Set(['v'])
    const store: Record<string, unknown> = { bookmarks: real }
    reviveMapsAndSets(store, { sets: ['bookmarks'] })
    expect(store.bookmarks).toBe(real)
  })

  it('handles null/undefined values by producing empty collections', () => {
    const store: Record<string, unknown> = { decks: null, bookmarks: undefined }
    reviveMapsAndSets(store, { maps: ['decks'], sets: ['bookmarks'] })
    expect(store.decks).toBeInstanceOf(Map)
    expect((store.decks as Map<unknown, unknown>).size).toBe(0)
    expect(store.bookmarks).toBeInstanceOf(Set)
    expect((store.bookmarks as Set<unknown>).size).toBe(0)
  })

  it('coerces a non-array value into an empty Set', () => {
    const store: Record<string, unknown> = { bookmarks: 'not-an-array' }
    reviveMapsAndSets(store, { sets: ['bookmarks'] })
    expect(store.bookmarks).toBeInstanceOf(Set)
    expect((store.bookmarks as Set<unknown>).size).toBe(0)
  })

  it('ignores keys not in the spec', () => {
    const store: Record<string, unknown> = { untouched: { a: 1 } }
    reviveMapsAndSets(store, { maps: ['decks'], sets: ['bookmarks'] })
    expect(store.untouched).toEqual({ a: 1 })
    expect(store.untouched).not.toBeInstanceOf(Map)
  })

  it('handles an empty spec without error', () => {
    const store: Record<string, unknown> = { a: 1 }
    reviveMapsAndSets(store, {})
    expect(store.a).toBe(1)
  })
})
