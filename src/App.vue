<script setup lang="ts">
import { ref, onErrorCaptured } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'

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
</script>

<template>
  <div class="app-layout">
    <nav class="sidebar">
      <div class="sidebar-brand">
        <span class="brand-icon">🇩🇪</span>
        <span class="brand-text">B1 Learn</span>
      </div>
      <ul class="nav-list">
        <li v-for="item in navItems" :key="item.to">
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
  width: 200px;
  min-width: 200px;
  background: #1a1a2e;
  color: #fff;
  padding: 1rem 0;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 100;
}

.bottom-nav {
  display: flex;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #1a1a2e;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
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
    margin-left: 200px;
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
  gap: 0.5rem;
  padding: 0.75rem 1.25rem 1.25rem;
  font-size: 1.1rem;
  font-weight: 700;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  margin-bottom: 0.5rem;
}

.nav-list {
  flex: 1;
  overflow-y: auto;
}

.nav-link,
.settings-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 1.25rem;
  color: rgba(255, 255, 255, 0.75);
  text-decoration: none;
  transition:
    background 0.15s,
    color 0.15s;
}

.nav-link:hover,
.settings-link:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  text-decoration: none;
}

.nav-link.active {
  background: rgba(67, 97, 238, 0.3);
  color: #fff;
  border-right: 3px solid #4361ee;
}

.settings-link {
  margin-top: auto;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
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
  color: rgba(255, 255, 255, 0.7);
  text-decoration: none;
  min-width: 44px;
  min-height: 44px;
  justify-content: center;
  flex: 1;
}

.bottom-nav-item.active {
  color: #4361ee;
}

.nav-icon {
  font-size: 1.2rem;
  line-height: 1;
}

.nav-label {
  font-size: 0.65rem;
}

.global-error-banner {
  background: #fee2e2;
  border: 1px solid #f87171;
  border-radius: 8px;
  padding: 0.6rem 1rem;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #991b1b;
  font-size: 0.9rem;
}

.global-error-banner button {
  background: none;
  border: none;
  cursor: pointer;
  color: #991b1b;
  font-size: 1rem;
  padding: 0.1rem;
}
</style>
