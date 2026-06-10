import { describe, it, expect, beforeEach } from 'vitest'
import { useCorrections } from '@/composables/useCorrections'
import type { CorrectionPayload } from '@/types'

const makePayload = (overrides: Partial<CorrectionPayload> = {}): CorrectionPayload => ({
  errors: [
    {
      original: 'ein Hunger',
      corrected: 'einen Hunger',
      explanation: 'Masculine noun, accusative.',
      category: 'grammar',
      startIndex: 8,
      endIndex: 18,
    },
  ],
  hasErrors: true,
  overallFeedback: 'Almost!',
  ...overrides,
})

describe('useCorrections', () => {
  let corrections: ReturnType<typeof useCorrections>

  beforeEach(() => {
    corrections = useCorrections()
    corrections.clearSession()
  })

  it('starts with an empty session log', () => {
    expect(corrections.sessionErrorLog.value).toHaveLength(0)
  })

  it('addCorrections appends errors to the log', () => {
    corrections.addCorrections({ timestamp: '2026-01-01T00:00:00.000Z', content: '' }, makePayload())
    expect(corrections.sessionErrorLog.value).toHaveLength(1)
    expect(corrections.sessionErrorLog.value[0]?.error.original).toBe('ein Hunger')
  })

  it('addCorrections does nothing when payload has no errors', () => {
    corrections.addCorrections({ timestamp: 'ts', content: '' }, makePayload({ errors: [], hasErrors: false }))
    expect(corrections.sessionErrorLog.value).toHaveLength(0)
  })

  it('appends errors from multiple messages', () => {
    corrections.addCorrections({ timestamp: 'ts1', content: '' }, makePayload())
    corrections.addCorrections({ timestamp: 'ts2', content: '' }, makePayload())
    expect(corrections.sessionErrorLog.value).toHaveLength(2)
  })

  it('caps the log at 200 entries', () => {
    for (let i = 0; i < 210; i++) {
      corrections.addCorrections({ timestamp: `ts${i}`, content: '' }, makePayload())
    }
    expect(corrections.sessionErrorLog.value.length).toBeLessThanOrEqual(200)
  })

  it('getErrorsByCategory groups errors correctly', () => {
    const p1 = makePayload()
    const p2: CorrectionPayload = {
      errors: [
        {
          original: 'Wort',
          corrected: 'Wörter',
          explanation: 'vocabulary',
          category: 'vocabulary',
          startIndex: 0,
          endIndex: 4,
        },
      ],
      hasErrors: true,
      overallFeedback: '',
    }
    corrections.addCorrections({ timestamp: 'ts1', content: '' }, p1)
    corrections.addCorrections({ timestamp: 'ts2', content: '' }, p2)

    const grouped = corrections.getErrorsByCategory()
    expect(grouped.grammar).toHaveLength(1)
    expect(grouped.vocabulary).toHaveLength(1)
    expect(grouped['word-order']).toHaveLength(0)
    expect(grouped.spelling).toHaveLength(0)
  })

  it('clearSession resets the log', () => {
    corrections.addCorrections({ timestamp: 'ts', content: '' }, makePayload())
    corrections.clearSession()
    expect(corrections.sessionErrorLog.value).toHaveLength(0)
  })

  it('applyCorrection replaces a single error span', () => {
    const content = 'Ich habe ein Hunger heute.'
    const error = makePayload().errors[0]!
    const result = corrections.applyCorrection(content, [error], 0)
    expect(result).toBe('Ich habe einen Hunger heute.')
  })

  it('applyAllCorrections replaces all error spans right-to-left', () => {
    const content = 'Ich gehe zu Schule und ich hat Hunger.'
    const errors = [
      {
        original: 'zu Schule',
        corrected: 'zur Schule',
        explanation: 'contraction',
        category: 'grammar' as const,
        startIndex: 9,
        endIndex: 18,
      },
      {
        original: 'hat',
        corrected: 'habe',
        explanation: 'wrong conjugation',
        category: 'grammar' as const,
        startIndex: 27,
        endIndex: 30,
      },
    ]
    const result = corrections.applyAllCorrections(content, errors)
    expect(result).toBe('Ich gehe zur Schule und ich habe Hunger.')
  })
})
