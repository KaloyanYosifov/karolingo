<script setup lang="ts">
defineProps<{ feedback: string }>()
</script>

<template>
  <div class="no-errors-badge">
    <span class="check">✓</span>
    <span class="feedback-text">{{ feedback || 'No errors' }}</span>
  </div>
</template>

<style scoped>
.no-errors-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(52, 211, 153, 0.15);
  border: 1px solid #34d399;
  border-radius: 6px;
  padding: 0.2rem 0.5rem;
  font-size: 0.78rem;
  color: #059669;
  margin-top: 0.3rem;
}

.check {
  font-weight: 700;
}
</style>
