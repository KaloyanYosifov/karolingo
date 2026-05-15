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
  background: #fff;
  border: 2px solid #d0d7de;
  border-radius: 8px;
  cursor: pointer;
  font-size: 1rem;
  font-weight: 500;
  color: #1a1a2e;
  transition: border-color 0.15s, background 0.15s, transform 0.1s;
  min-height: 44px;
  user-select: none;
}

.word-tile:hover:not(.disabled) {
  border-color: #4361ee;
  background: #f0f3ff;
}

.word-tile:active:not(.disabled) {
  transform: scale(0.94);
}

.word-tile:focus {
  outline: 2px solid #4361ee;
  outline-offset: 2px;
}

.word-tile.selected {
  border-color: #4361ee;
  background: #4361ee;
  color: #fff;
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
  background: #1a1a2e;
  color: #fff;
  border-radius: 8px;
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
  border-top-color: #1a1a2e;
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
