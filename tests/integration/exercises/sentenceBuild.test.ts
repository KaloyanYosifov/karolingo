import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ExerciseView from '@/views/ExerciseView.vue'
import { useExerciseStore } from '@/stores/exercise'
import type { Sentence, Word } from '@/types'

const mockWords: Word[] = [
  {
    id: 'w-001',
    german: 'gehen',
    english: 'to go',
    partOfSpeech: 'verb',
    exampleSentence: 'Ich gehe ins Kino.',
    exampleTranslation: 'I go to the cinema.',
    category: 'daily-life',
    level: 'B1',
    source: 'seed',
  },
]

const mockSentences: Sentence[] = [
  {
    id: 's-001',
    english: 'I go to the cinema.',
    german: 'Ich gehe ins Kino.',
    words: ['w-001'],
    distractors: [],
    category: 'daily-life',
    difficulty: 2,
    source: 'seed',
  },
]

describe('Sentence Build Exercise Flow (Integration)', () => {
  let router: ReturnType<typeof createRouter>

  beforeEach(() => {
    setActivePinia(createPinia())
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/exercises', component: ExerciseView },
        { path: '/exercises/results', component: { template: '<div>Results</div>' } },
      ],
    })
  })

  it('loads exercises from the store when mounted', async () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)

    const wrapper = mount(ExerciseView, {
      global: { plugins: [router] },
    })

    await router.push('/exercises')
    await wrapper.vm.$nextTick()

    expect(store.currentSession.length).toBeGreaterThan(0)
  })

  it('records progress in exercise store after submission', async () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)

    const exerciseId = store.currentSession[0]?.id
    if (exerciseId) {
      store.submitAnswer(exerciseId, 'Ich gehe ins Kino.', true)
      const progress = store.exerciseProgress.get(exerciseId)
      expect(progress?.attempts).toBe(1)
      expect(progress?.correctCount).toBe(1)
    }
  })

  it('completeSession returns summary after exercises are done', () => {
    const store = useExerciseStore()
    store.startSession(mockSentences, mockWords)

    const exercise = store.currentSession[0]
    if (exercise) {
      store.submitAnswer(exercise.id, 'Ich gehe ins Kino.', true)
      const summary = store.completeSession()
      expect(summary).not.toBeNull()
      expect(summary!.total).toBeGreaterThan(0)
    }
  })
})
