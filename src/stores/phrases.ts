import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ColloquialPhrase } from '@/types'
import { mapSetSerializer } from './persistSerializer'

export const usePhraseStore = defineStore(
  'phrases',
  () => {
    const phrases = ref<ColloquialPhrase[]>([])
    const bookmarks = ref<Set<string>>(new Set())

    function loadPhrases(data: ColloquialPhrase[]) {
      phrases.value = data
    }

    function filterByCategory(category: string): ColloquialPhrase[] {
      if (category === 'all') return phrases.value
      return phrases.value.filter((p) => p.category === category)
    }

    function bookmarkPhrase(phraseId: string) {
      if (bookmarks.value.has(phraseId)) {
        bookmarks.value.delete(phraseId)
      } else {
        bookmarks.value.add(phraseId)
      }
    }

    function getBookmarked(): ColloquialPhrase[] {
      return phrases.value.filter((p) => bookmarks.value.has(p.id))
    }

    function addPhrase(phrase: ColloquialPhrase) {
      if (!phrases.value.some((p) => p.id === phrase.id)) {
        phrases.value.push(phrase)
      }
    }

    return { phrases, bookmarks, loadPhrases, filterByCategory, bookmarkPhrase, getBookmarked, addPhrase }
  },
  {
    persist: {
      serializer: mapSetSerializer,
      afterHydrate: (ctx) => {
        if (!(ctx.store.bookmarks instanceof Set)) {
          ctx.store.bookmarks = new Set(
            Array.isArray(ctx.store.bookmarks) ? ctx.store.bookmarks : [],
          )
        }
      },
    },
  },
)
