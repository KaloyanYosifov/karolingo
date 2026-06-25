import { describe, it, expect } from 'vitest'
import {
  normalizeToken,
  scoreAttempt,
  applySynonyms,
  CLARITY_THRESHOLD,
} from '@/services/pronunciation'
import type { PronounceWord, PronunciationResult } from '@/types'

function words(pairs: [string, number][]): PronounceWord[] {
  let t = 0
  return pairs.map(([word, probability]) => {
    const start = t
    t += 0.3
    return { word, start, end: t, probability }
  })
}

describe('normalizeToken', () => {
  it('lowercases and strips punctuation', () => {
    expect(normalizeToken('Kaffee!')).toBe('kaffee')
    expect(normalizeToken('"Hallo,"')).toBe('hallo')
  })

  it('treats ß/ss and umlaut digraphs as equal', () => {
    expect(normalizeToken('Straße')).toBe(normalizeToken('Strasse'))
    expect(normalizeToken('Tschüss')).toBe(normalizeToken('Tschuess'))
    expect(normalizeToken('schön')).toBe(normalizeToken('schoen'))
    expect(normalizeToken('Äpfel')).toBe(normalizeToken('aepfel'))
  })
})

describe('scoreAttempt', () => {
  const target = 'Ich hätte gern einen Kaffee'

  it('scores a perfect, clear read as all good and ~100', () => {
    const res = scoreAttempt(target, {
      text: 'Ich hätte gern einen Kaffee',
      words: words([
        ['Ich', 0.97],
        ['hätte', 0.95],
        ['gern', 0.96],
        ['einen', 0.94],
        ['Kaffee', 0.98],
      ]),
    })
    expect(res.perWord.every((w) => w.status === 'good')).toBe(true)
    expect(res.intelligibility).toBe(1)
    expect(res.overall).toBeGreaterThanOrEqual(90)
    expect(res.quality).toBe(5)
  })

  it('marks an omitted word as missed', () => {
    const res = scoreAttempt(target, {
      text: 'Ich hätte gern Kaffee',
      words: words([
        ['Ich', 0.97],
        ['hätte', 0.95],
        ['gern', 0.96],
        ['Kaffee', 0.98],
      ]),
    })
    const einen = res.perWord.find((w) => w.target === 'einen')
    expect(einen?.status).toBe('missed')
    expect(res.intelligibility).toBeCloseTo(4 / 5)
    expect(res.troubleWords).toContain('einen')
  })

  it('marks a substituted word as wrong and records what was heard', () => {
    const res = scoreAttempt(target, {
      text: 'Ich hätte gern einen Tee',
      words: words([
        ['Ich', 0.97],
        ['hätte', 0.95],
        ['gern', 0.96],
        ['einen', 0.94],
        ['Tee', 0.9],
      ]),
    })
    const last = res.perWord.find((w) => w.target === 'Kaffee')
    expect(last?.status).toBe('wrong')
    expect(last?.spoken).toBe('Tee')
  })

  it('does not penalize target words when extra words are spoken', () => {
    const res = scoreAttempt('Ich gehe', {
      text: 'Ich gehe jetzt nach Hause',
      words: words([
        ['Ich', 0.96],
        ['gehe', 0.95],
        ['jetzt', 0.9],
        ['nach', 0.9],
        ['Hause', 0.9],
      ]),
    })
    expect(res.perWord).toHaveLength(2)
    expect(res.perWord.every((w) => w.status === 'good')).toBe(true)
    expect(res.intelligibility).toBe(1)
  })

  it('treats ß and umlaut spellings as matches', () => {
    const res = scoreAttempt('Die Straße ist schön', {
      text: 'die strasse ist schoen',
      words: words([
        ['die', 0.9],
        ['strasse', 0.9],
        ['ist', 0.9],
        ['schoen', 0.9],
      ]),
    })
    expect(res.perWord.every((w) => w.status === 'good')).toBe(true)
  })

  it('flags a matched but low-probability word as shaky', () => {
    const res = scoreAttempt('Ich gehe', {
      text: 'Ich gehe',
      words: words([
        ['Ich', 0.95],
        ['gehe', CLARITY_THRESHOLD - 0.2],
      ]),
    })
    const gehe = res.perWord.find((w) => w.target === 'gehe')
    expect(gehe?.status).toBe('shaky')
    // shaky still counts as recognized for intelligibility
    expect(res.intelligibility).toBe(1)
    expect(res.troubleWords).toContain('gehe')
  })

  it('returns all missed and a zero score for an empty transcript', () => {
    const res = scoreAttempt(target, { text: '', words: [] })
    expect(res.perWord.every((w) => w.status === 'missed')).toBe(true)
    expect(res.intelligibility).toBe(0)
    expect(res.overall).toBe(0)
    expect(res.quality).toBe(0)
  })

  it('falls back to text tokens (no clarity penalty) when word data is absent', () => {
    const res = scoreAttempt('Ich gehe', { text: 'Ich gehe', words: [] })
    expect(res.perWord.every((w) => w.status === 'good')).toBe(true)
    expect(res.clarity).toBe(res.intelligibility)
    expect(res.overall).toBe(100)
  })
})

describe('applySynonyms', () => {
  // "Die Besprechung" target, learner said "Das Meeting" — both words substituted.
  function meetingAttempt(): PronunciationResult {
    const scored = scoreAttempt('Die Besprechung dauert eine Stunde', {
      text: 'Das Meeting dauert eine Stunde',
      words: words([
        ['Das', 0.95],
        ['Meeting', 0.96],
        ['dauert', 0.94],
        ['eine', 0.95],
        ['Stunde', 0.97],
      ]),
    })
    return { ...scored, itemId: 's-1', attemptedAt: '2026-06-24T10:00:00.000Z' }
  }

  it('scores the strict read low when synonyms are not accepted', () => {
    const res = meetingAttempt()
    expect(res.perWord[0]?.status).toBe('wrong') // Das vs Die
    expect(res.perWord[1]?.status).toBe('wrong') // Meeting vs Besprechung
    expect(res.overall).toBeLessThan(80)
  })

  it('upgrades accepted substitutions to variant and raises the score', () => {
    const res = meetingAttempt()
    const upgraded = applySynonyms(res, new Set([0, 1]))
    expect(upgraded.perWord[0]?.status).toBe('variant')
    expect(upgraded.perWord[1]?.status).toBe('variant')
    // all five target words now count as recognized
    expect(upgraded.intelligibility).toBe(1)
    expect(upgraded.overall).toBeGreaterThan(res.overall)
    expect(upgraded.troubleWords).not.toContain('Die')
    expect(upgraded.troubleWords).not.toContain('Besprechung')
  })

  it('only upgrades the indices the judge accepted', () => {
    const res = meetingAttempt()
    const upgraded = applySynonyms(res, new Set([1])) // accept Meeting, not the article
    expect(upgraded.perWord[0]?.status).toBe('wrong')
    expect(upgraded.perWord[1]?.status).toBe('variant')
  })

  it('preserves identity fields', () => {
    const upgraded = applySynonyms(meetingAttempt(), new Set([1]))
    expect(upgraded.itemId).toBe('s-1')
    expect(upgraded.attemptedAt).toBe('2026-06-24T10:00:00.000Z')
  })
})
