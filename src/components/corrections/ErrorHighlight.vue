<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import type { CorrectionError } from '@/types'
import CorrectionTooltip from './CorrectionTooltip.vue'

const props = defineProps<{
  content: string
  errors: CorrectionError[]
}>()

const emit = defineEmits<{
  'ask-why': [error: CorrectionError]
  'apply-one': [errorIndex: number]
  'apply-all': []
}>()

const activeTooltipIndex = ref<number | null>(null)
const tooltipStyle = ref<Record<string, string>>({})

interface Segment {
  text: string
  isError: boolean
  errorIndex: number | null
}

const segments = computed((): Segment[] => {
  if (!props.errors.length) {
    return [{ text: props.content, isError: false, errorIndex: null }]
  }

  type Span = { start: number; end: number; errorIndex: number }
  const spans: Span[] = []
  for (let i = 0; i < props.errors.length; i++) {
    const e = props.errors[i]
    if (!e || typeof e.original !== 'string' || e.original.length === 0) continue
    let start = e.startIndex
    let end = e.endIndex
    if (props.content.slice(start, end) !== e.original) {
      const idx = props.content.indexOf(e.original)
      if (idx === -1) continue
      start = idx
      end = idx + e.original.length
    }
    spans.push({ start, end, errorIndex: i })
  }

  if (!spans.length) {
    return [{ text: props.content, isError: false, errorIndex: null }]
  }

  spans.sort((a, b) => a.start - b.start)
  const result: Segment[] = []
  let cursor = 0
  for (const span of spans) {
    if (span.start > cursor) {
      result.push({ text: props.content.slice(cursor, span.start), isError: false, errorIndex: null })
    }
    result.push({ text: props.content.slice(span.start, span.end), isError: true, errorIndex: span.errorIndex })
    cursor = span.end
  }
  if (cursor < props.content.length) {
    result.push({ text: props.content.slice(cursor), isError: false, errorIndex: null })
  }
  return result
})

function openTooltip(errorIndex: number, event: MouseEvent) {
  event.stopPropagation()
  if (activeTooltipIndex.value === errorIndex) {
    closeTooltip()
    return
  }

  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  // Clamp horizontally so the tooltip (max 280px wide) stays inside the viewport
  const safeLeft = Math.min(rect.left, Math.max(0, window.innerWidth - 296))

  // Show above the span; fall back to below if not enough room
  if (rect.top > 180) {
    tooltipStyle.value = {
      bottom: `${window.innerHeight - rect.top + 8}px`,
      left: `${safeLeft}px`,
    }
  } else {
    tooltipStyle.value = {
      top: `${rect.bottom + 8}px`,
      left: `${safeLeft}px`,
    }
  }

  activeTooltipIndex.value = errorIndex
}

function closeTooltip() {
  activeTooltipIndex.value = null
}

// Close on any outside click or scroll
onMounted(() => {
  document.addEventListener('click', closeTooltip)
  document.addEventListener('scroll', closeTooltip, true)
})
onUnmounted(() => {
  document.removeEventListener('click', closeTooltip)
  document.removeEventListener('scroll', closeTooltip, true)
})
</script>

<template>
  <span class="error-highlight-wrap">
    <template v-for="(seg, idx) in segments" :key="idx">
      <span v-if="!seg.isError">{{ seg.text }}</span>
      <span
        v-else
        class="error-span"
        :class="errors[seg.errorIndex!]?.category"
        @click="openTooltip(seg.errorIndex!, $event)"
      >{{ seg.text }}<span class="error-underline" /></span>
    </template>
  </span>

  <!-- Teleport renders the tooltip directly in <body> so no parent overflow can clip it -->
  <Teleport to="body">
    <div
      v-if="activeTooltipIndex !== null"
      class="teleported-tooltip"
      :style="tooltipStyle"
      @click.stop
    >
      <CorrectionTooltip
        :error="errors[activeTooltipIndex]!"
        @apply-one="emit('apply-one', activeTooltipIndex!); closeTooltip()"
        @ask-why="emit('ask-why', errors[activeTooltipIndex!]!); closeTooltip()"
      />
    </div>
  </Teleport>
</template>

<style scoped>
.error-highlight-wrap {
  white-space: pre-wrap;
  word-break: break-word;
}

.error-span {
  position: relative;
  cursor: pointer;
  border-bottom: 2px solid #f87171;
  padding-bottom: 1px;
  border-radius: 2px;
  background: rgba(248, 113, 113, 0.12);
}

.error-span.vocabulary {
  border-bottom-color: #fbbf24;
  background: rgba(251, 191, 36, 0.12);
}

.error-span.word-order {
  border-bottom-color: #a78bfa;
  background: rgba(167, 139, 250, 0.12);
}

.error-span.spelling {
  border-bottom-color: #f97316;
  background: rgba(249, 115, 22, 0.12);
}

.teleported-tooltip {
  position: fixed;
  z-index: 9999;
}

@media (max-width: 480px) {
  .teleported-tooltip {
    left: 0.5rem !important;
    right: 0.5rem;
    max-width: calc(100vw - 1rem);
  }
}
</style>
