<script setup lang="ts">
import { ref, computed, onErrorCaptured } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import SyncStatus from '@/components/common/SyncStatus.vue'
import { voiceAvailable } from '@/services/capabilities'

const route = useRoute()
const appError = ref<string | null>(null)

onErrorCaptured((err) => {
  if (err instanceof Error) {
    appError.value = err.message
  }
  return false
})

const navItems = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/exercises', label: 'Practice', icon: '📝' },
  { to: '/chat', label: 'Chat', icon: '💬' },
  { to: '/flashcards', label: 'Flashcards', icon: '🃏' },
  { to: '/phrases', label: 'Phrases', icon: '💡' },
  { to: '/import', label: 'Import', icon: '📥' },
]
// The mobile bottom bar has no room for more items; Home links to Speaking there.
const sidebarItems = computed(() =>
  voiceAvailable.value
    ? [...navItems.slice(0, 5), { to: '/speaking', label: 'Speaking', icon: '🗣️' }, ...navItems.slice(5)]
    : navItems,
)
</script>

<template>
  <div class="app-layout">
    <nav class="sidebar">
      <div class="sidebar-brand">
        <span class="brand-mark"><i class="bm-dot"></i><i class="bm-sq"></i></span>
        <span class="brand-text">KAROLINGO</span>
      </div>
      <ul class="nav-list">
        <li v-for="item in sidebarItems" :key="item.to">
          <RouterLink
            :to="item.to"
            class="nav-link"
            :class="{
              active: item.to === '/' ? route.path === '/' : route.path.startsWith(item.to),
            }"
          >
            <span class="nav-icon">{{ item.icon }}</span>
            <span class="nav-label">{{ item.label }}</span>
          </RouterLink>
        </li>
      </ul>
      <RouterLink to="/settings" class="settings-link">
        <span>⚙️</span>
        <span>Settings</span>
      </RouterLink>
    </nav>

    <main class="main-content">
      <SyncStatus />
      <div v-if="appError" class="global-error-banner">
        <span>⚠ {{ appError }}</span>
        <button @click="appError = null">✕</button>
      </div>
      <RouterView />
    </main>

    <nav class="bottom-nav">
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="bottom-nav-item"
        :class="{
          active: item.to === '/' ? route.path === '/' : route.path.startsWith(item.to),
        }"
      >
        <span class="nav-icon">{{ item.icon }}</span>
        <span class="nav-label">{{ item.label }}</span>
      </RouterLink>
      <RouterLink
        to="/settings"
        class="bottom-nav-item"
        :class="{ active: route.path === '/settings' }"
      >
        <span class="nav-icon">⚙️</span>
        <span class="nav-label">Settings</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.app-layout {
  display: flex;
  width: 100%;
  height: 100dvh;
}

.sidebar {
  display: none;
  flex-direction: column;
  width: 224px;
  min-width: 224px;
  background: var(--color-ink);
  color: var(--paper);
  padding: 0;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 100;
  border-right: var(--border-w) solid var(--color-ink);
}

.bottom-nav {
  display: flex;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--color-ink);
  border-top: var(--border-w) solid var(--yellow);
  z-index: 100;
  justify-content: space-around;
  padding: 0.25rem 0;
  padding-bottom: calc(0.25rem + env(safe-area-inset-bottom));
}

@media (min-width: 768px) {
  .sidebar {
    display: flex;
  }
  .main-content {
    margin-left: 224px;
    padding-bottom: 1rem !important;
    padding-top: var(--page-padding);
  }
  .bottom-nav {
    display: none;
  }
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 1.5rem 1.4rem;
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  border-bottom: var(--border-w) solid var(--paper);
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.brand-mark i {
  width: 18px;
  height: 18px;
  display: inline-block;
}
.bm-dot {
  background: var(--red);
  border-radius: 50%;
}
.bm-sq {
  background: var(--yellow);
}

.nav-list {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 0;
}

.nav-link,
.settings-link {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.7rem 1.4rem;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 1rem;
  letter-spacing: 0.01em;
  color: rgba(242, 236, 225, 0.66);
  text-decoration: none;
  border-left: 5px solid transparent;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
}

.nav-link:hover,
.settings-link:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--paper);
  text-decoration: none;
}

.nav-link.active {
  background: rgba(255, 255, 255, 0.05);
  color: var(--paper);
  border-left: 5px solid var(--yellow);
}

.settings-link {
  margin-top: auto;
  padding: 1.1rem 1.4rem;
  border-top: var(--border-w) solid var(--paper);
  border-left: 5px solid transparent;
}

.main-content {
  flex: 1;
  padding: var(--page-padding);
  padding-top: calc(var(--page-padding) + env(safe-area-inset-top));
  padding-right: var(--page-padding);
  padding-bottom: calc(6rem + env(safe-area-inset-bottom));
  padding-left: var(--page-padding);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

.bottom-nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.4rem 0.25rem;
  color: rgba(242, 236, 225, 0.6);
  text-decoration: none;
  min-width: 44px;
  min-height: 44px;
  justify-content: center;
  flex: 1;
  border-top: 3px solid transparent;
}

.bottom-nav-item.active {
  color: var(--yellow);
  border-top: 3px solid var(--yellow);
}

.nav-icon {
  font-size: 1.2rem;
  line-height: 1;
}

.bottom-nav-item .nav-label {
  font-size: 0.65rem;
  font-family: var(--font-display);
  font-weight: 600;
}

.global-error-banner {
  background: var(--red);
  border: var(--border-w) solid var(--ink);
  box-shadow: var(--shadow-offset-sm);
  padding: 0.7rem 1rem;
  margin-bottom: 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--paper);
  font-weight: 600;
  font-size: 0.9rem;
}

.global-error-banner button {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--paper);
  font-size: 1rem;
  padding: 0.1rem;
}
</style>
