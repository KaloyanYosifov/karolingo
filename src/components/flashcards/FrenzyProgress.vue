<script setup lang="ts">
import { computed, watch, ref } from 'vue'

const props = defineProps<{
  currentIndex: number
  total: number
  score: number
  streak: number
  comboMultiplier: number
}>()

const progress = computed(() => (props.total > 0 ? (props.currentIndex / props.total) * 100 : 0))
const showComboPulse = ref(false)
const milestoneText = ref('')

watch(
  () => props.comboMultiplier,
  (newVal, oldVal) => {
    if (newVal > (oldVal ?? 1)) {
      showComboPulse.value = true
      setTimeout(() => {
        showComboPulse.value = false
      }, 600)
    }
  },
)

watch(
  () => props.streak,
  (newVal) => {
    if (newVal === 3) milestoneText.value = 'On Fire!'
    else if (newVal === 5) milestoneText.value = 'Unstoppable!'
    else if (newVal === 10) milestoneText.value = 'Legendary!'
    else return

    setTimeout(() => {
      milestoneText.value = ''
    }, 1500)
  },
)
</script>

<template>
  <div class="frenzy-progress">
    <div class="progress-row">
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progress + '%' }" />
      </div>
      <span class="progress-text">{{ currentIndex }} / {{ total }}</span>
    </div>

    <div class="stats-row">
      <div class="stat score">
        <span class="stat-value">{{ score }}</span>
        <span class="stat-label">Score</span>
      </div>

      <div class="stat streak">
        <span class="stat-value">{{ streak }}</span>
        <span class="stat-label">Streak</span>
      </div>

      <div v-if="comboMultiplier > 1" class="combo-badge" :class="{ pulse: showComboPulse }">
        {{ comboMultiplier }}x
      </div>
    </div>

    <Transition name="milestone">
      <div v-if="milestoneText" class="milestone-overlay">
        {{ milestoneText }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.frenzy-progress {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.progress-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: var(--color-border);
  border-radius: 0;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-action);
  border-radius: 0;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 0.8rem;
  color: var(--ink-faint);
  font-weight: 600;
  white-space: nowrap;
}

.stats-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-ink);
}

.stat-label {
  font-size: 0.7rem;
  color: var(--ink-faint);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.combo-badge {
  background: #f59e0b;
  color: #fff;
  font-weight: 800;
  font-size: 1rem;
  padding: 0.2rem 0.6rem;
  border-radius: 0;
  transition: transform 0.2s;
}

.combo-badge.pulse {
  animation: comboPulse 0.4s ease-out;
}

@keyframes comboPulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.3); }
  100% { transform: scale(1); }
}

.milestone-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 1.5rem;
  font-weight: 800;
  color: #f59e0b;
  text-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
  pointer-events: none;
}

.milestone-enter-active {
  animation: milestoneIn 0.4s ease-out;
}
.milestone-leave-active {
  animation: milestoneOut 0.6s ease-in;
}

@keyframes milestoneIn {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
  100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
}

@keyframes milestoneOut {
  0% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
}
</style>
