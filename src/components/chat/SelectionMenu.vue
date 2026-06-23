<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'

const props = defineProps<{ x: number; y: number; canDictionary: boolean }>()
const emit = defineEmits<{ dictionary: []; 'ask-ai': []; close: [] }>()

const MENU_WIDTH = 180

// Clamp to the viewport so the menu never spills off the right/bottom edge.
const style = computed(() => ({
  left: `${Math.min(props.x, Math.max(8, window.innerWidth - MENU_WIDTH - 8))}px`,
  top: `${Math.min(props.y, Math.max(8, window.innerHeight - 100))}px`,
}))

function close() {
  emit('close')
}

onMounted(() => {
  document.addEventListener('click', close)
  document.addEventListener('scroll', close, true)
})
onUnmounted(() => {
  document.removeEventListener('click', close)
  document.removeEventListener('scroll', close, true)
})
</script>

<template>
  <Teleport to="body">
    <div class="selection-menu" :style="style" @click.stop>
      <button v-if="canDictionary" class="menu-item" @click="emit('dictionary')">
        📖 Dictionary
      </button>
      <button class="menu-item" @click="emit('ask-ai')">🤖 Ask AI</button>
    </div>
  </Teleport>
</template>

<style scoped>
.selection-menu {
  position: fixed;
  z-index: 9999;
  width: 180px;
  background: var(--color-ink);
  border-radius: 0;
  padding: 0.3rem;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.menu-item {
  background: transparent;
  border: none;
  color: #f0f0f0;
  text-align: left;
  padding: 0.5rem 0.6rem;
  border-radius: 0;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.menu-item:hover {
  background: rgba(255, 255, 255, 0.12);
}

@media (max-width: 480px) {
  .menu-item {
    padding: 0.65rem 0.6rem;
    min-height: 44px;
  }
}
</style>
