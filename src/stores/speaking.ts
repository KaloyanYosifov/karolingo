import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  SpeakingItem,
  SpeakingSession,
  PronunciationResult,
  PronunciationMastery,
  Sentence,
  ColloquialPhrase,
} from '@/types'
import { sm2, isDue } from '@/services/spacedRepetition'
import { mapSetSerializer, reviveMapsAndSets } from './persistSerializer'

const DEFAULT_SESSION_SIZE = 10

function newMastery(itemId: string): PronunciationMastery {
  return {
    itemId,
    interval: 0,
    repetition: 0,
    efactor: 2.5,
    dueDate: new Date().toISOString(),
    lastScore: 0,
  }
}

export const useSpeakingStore = defineStore(
  'speaking',
  () => {
    const session = ref<SpeakingSession | null>(null)
    const mastery = ref<Map<string, PronunciationMastery>>(new Map())

    const currentItem = computed<SpeakingItem | null>(() => {
      const s = session.value
      if (!s || s.currentIndex >= s.items.length) return null
      return s.items[s.currentIndex] ?? null
    })

    const isComplete = computed(
      () => !!session.value && session.value.currentIndex >= session.value.items.length,
    )

    const dueCount = computed(() => {
      let n = 0
      for (const m of mastery.value.values()) if (isDue(m)) n++
      return n
    })

    function buildItems(sentences: Sentence[], phrases: ColloquialPhrase[]): SpeakingItem[] {
      const fromSentences: SpeakingItem[] = sentences.map((s) => ({
        id: `s-${s.id}`,
        german: s.german,
        english: s.english,
        source: 'sentence',
      }))
      const fromPhrases: SpeakingItem[] = phrases.map((p) => ({
        id: `p-${p.id}`,
        german: p.german,
        english: p.meaning,
        source: 'phrase',
      }))
      return [...fromSentences, ...fromPhrases]
    }

    // Lower rank = practiced sooner. Due (and low-scoring) first, then new, then well-known.
    function selectItems(pool: SpeakingItem[], size: number): SpeakingItem[] {
      const rank = (item: SpeakingItem): number => {
        const m = mastery.value.get(item.id)
        if (!m) return 1 // new — middle priority
        if (isDue(m)) return -1 + m.lastScore / 100 // due: lower score → earlier
        return 2 + m.lastScore / 100 // not due → later
      }
      return [...pool].sort((a, b) => rank(a) - rank(b)).slice(0, size)
    }

    function startSession(
      sentences: Sentence[],
      phrases: ColloquialPhrase[],
      size = DEFAULT_SESSION_SIZE,
    ) {
      const items = selectItems(buildItems(sentences, phrases), size)
      session.value = {
        id: `speaking-${Date.now()}`,
        items,
        currentIndex: 0,
        results: [],
        status: 'active',
        startedAt: new Date().toISOString(),
        completedAt: null,
      }
    }

    function recordResult(result: PronunciationResult) {
      if (!session.value) return
      session.value.results.push(result)
      const existing = mastery.value.get(result.itemId) ?? newMastery(result.itemId)
      const updated = sm2(existing, result.quality)
      updated.lastScore = result.overall
      mastery.value.set(result.itemId, updated)
    }

    function next() {
      if (!session.value) return
      session.value.currentIndex++
      if (session.value.currentIndex >= session.value.items.length) {
        session.value.status = 'completed'
        session.value.completedAt = new Date().toISOString()
      }
    }

    function abandonSession() {
      if (session.value && session.value.status === 'active') session.value.status = 'abandoned'
      session.value = null
    }

    return {
      session,
      mastery,
      currentItem,
      isComplete,
      dueCount,
      buildItems,
      selectItems,
      startSession,
      recordResult,
      next,
      abandonSession,
    }
  },
  {
    persist: {
      serializer: mapSetSerializer,
      afterHydrate: (ctx) => reviveMapsAndSets(ctx.store, { maps: ['mastery'] }),
    },
  },
)
