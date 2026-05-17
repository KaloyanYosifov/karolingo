import { createRouter, createWebHistory } from 'vue-router'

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
      beforeEnter: (_to, _from, next) => {
        next()
      },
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
      beforeEnter: (_to, _from, next) => {
        next()
      },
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
      path: '/flashcards/:deckId',
      name: 'flashcard-review',
      component: () => import('../views/FlashcardReviewView.vue'),
      beforeEnter: (_to, _from, next) => {
        next()
      },
    },
    {
      path: '/phrases',
      name: 'phrases',
      component: () => import('../views/PhrasesView.vue'),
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
