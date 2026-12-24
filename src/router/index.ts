import { createRouter, createWebHistory } from 'vue-router'
import { voiceAvailable } from '@/services/capabilities'

const requireVoice = () => (voiceAvailable.value ? true : { name: 'home' })

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
    },
    {
      path: '/exercises',
      name: 'exercises',
      component: () => import('../views/ExerciseView.vue'),
    },
    {
      path: '/exercises/results',
      name: 'results',
      component: () => import('../views/ResultsView.vue'),
    },
    {
      path: '/chat',
      name: 'chat',
      component: () => import('../views/ChatView.vue'),
    },
    {
      path: '/chat/:agentId',
      name: 'chat-agent',
      component: () => import('../views/ChatView.vue'),
    },
    {
      path: '/flashcards',
      name: 'flashcards',
      component: () => import('../views/FlashcardsView.vue'),
    },
    {
      path: '/flashcards/frenzy',
      name: 'flashcard-frenzy',
      component: () => import('../views/FlashcardFrenzyView.vue'),
    },
    {
      path: '/flashcards/:deckId/speak',
      name: 'flashcard-speak',
      component: () => import('../views/FlashcardSpeakView.vue'),
      beforeEnter: requireVoice,
    },
    {
      path: '/flashcards/:deckId',
      name: 'flashcard-review',
      component: () => import('../views/FlashcardReviewView.vue'),
    },
    {
      path: '/phrases',
      name: 'phrases',
      component: () => import('../views/PhrasesView.vue'),
    },
    {
      path: '/speaking',
      name: 'speaking',
      component: () => import('../views/SpeakingView.vue'),
      beforeEnter: requireVoice,
    },
    {
      path: '/import',
      name: 'import',
      component: () => import('../views/ImportView.vue'),
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/SettingsView.vue'),
    },
  ],
})

export default router
