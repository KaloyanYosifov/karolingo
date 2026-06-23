<script setup lang="ts">
import { ref } from 'vue'
import type { Word } from '@/types'

const props = withDefaults(
  defineProps<{
    word: Word
    selected?: boolean
    disabled?: boolean
  }>(),
  {
    selected: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  click: [word: Word]
}>()

const showTooltip = ref(false)

function handleClick() {
  if (!props.disabled) {
    emit('click', props.word)
  }
}
</script>

<template>
  <div
    class="word-tile"
    :class="{ selected, disabled }"
    data-testid="word-tile"
    role="button"
    :tabindex="disabled ? -1 : 0"
    @click="handleClick"
    @keydown.enter="handleClick"
    @keydown.space.prevent="handleClick"
    @mouseenter="showTooltip = true"
    @mouseleave="showTooltip = false"
    @focus="showTooltip = true"
    @blur="showTooltip = false"
  >
    <span class="tile-text">{{ word.german }}</span>

    <Transition name="tooltip-fade">
      <div v-if="showTooltip" class="tooltip">
        <div class="tooltip-english">{{ word.english }}</div>
        <div class="tooltip-meta">
          <span class="tooltip-pos">{{ word.partOfSpeech }}</span>
          <span v-if="word.gender" class="tooltip-gender">{{ word.gender }}</span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.word-tile {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 1rem;
  background: var(--paper);
  border: var(--border-w) solid var(--ink);
  cursor: pointer;
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
  transition: background 0.15s, color 0.15s, transform 0.1s, box-shadow 0.12s;
  min-height: 44px;
  user-select: none;
}

.word-tile:hover:not(.disabled) {
  transform: translate(-2px, -2px);
  box-shadow: var(--shadow-offset-sm);
}

.word-tile:active:not(.disabled) {
  transform: translate(1px, 1px);
  box-shadow: 1px 1px 0 var(--ink);
}

.word-tile:focus {
  outline: 3px solid var(--yellow);
  outline-offset: 2px;
}

.word-tile.selected {
  background: var(--color-primary);
  color: var(--paper);
}

.word-tile.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-ink);
  color: #fff;
  border-radius: 0;
  padding: 0.5rem 0.75rem;
  min-width: 140px;
  text-align: center;
  z-index: 50;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: var(--color-ink);
}

.tooltip-english {
  font-size: 0.9rem;
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.tooltip-meta {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  font-size: 0.75rem;
  opacity: 0.8;
}

.tooltip-gender {
  font-style: italic;
}

.tooltip-fade-enter-active,
.tooltip-fade-leave-active {
  transition: opacity 0.15s;
}

.tooltip-fade-enter-from,
.tooltip-fade-leave-to {
  opacity: 0;
}

@media (max-width: 480px) {
  .word-tile {
    padding: 0.4rem 0.75rem;
    font-size: 0.9rem;
  }

  .tooltip {
    max-width: 200px;
    font-size: 0.85rem;
  }
}
</style>
