<script setup lang="ts">
const CATEGORIES = ['all', 'greetings', 'reactions', 'opinions', 'slang', 'idioms', 'filler-words']

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [category: string] }>()
</script>

<template>
  <div class="category-list">
    <button
      v-for="cat in CATEGORIES"
      :key="cat"
      class="category-chip"
      :class="{ active: modelValue === cat }"
      @click="emit('update:modelValue', cat)"
    >
      {{ cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1) }}
    </button>
  </div>
</template>

<style scoped>
.category-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.category-chip {
  padding: 0.35rem 0.9rem;
  border-radius: 0;
  border: 1.5px solid var(--color-border);
  background: var(--color-surface);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  color: var(--color-text-muted);
  transition: all 0.15s;
  font-family: inherit;
}

.category-chip:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.category-chip.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

@media (max-width: 480px) {
  .category-list {
    gap: 0.35rem;
    overflow-x: auto;
    flex-wrap: nowrap;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 0.25rem;
  }

  .category-chip {
    flex-shrink: 0;
  }
}
</style>
