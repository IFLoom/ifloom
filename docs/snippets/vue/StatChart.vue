<script setup lang="ts">
import { computed } from 'vue'
import { view } from './runner.ts'

const stat = computed(() => view.value.statsById.coins)
// The past turns, then now. A stat with no `history` in content has none here either.
const values = computed(() => (stat.value?.history?.length ? [...stat.value.history, stat.value.value] : []))
const points = computed(() => {
  const low = Math.min(...values.value)
  const spread = Math.max(...values.value) - low || 1
  return values.value.map((value, at) => `${(at / (values.value.length - 1)) * 100},${100 - ((value - low) / spread) * 100}`).join(' ')
})
</script>

<template>
  <template v-if="stat && values.length">
    <p>{{ stat.label }} {{ stat.text }}, from {{ values[0] }} {{ values.length - 1 }} turns ago</p>
    <!-- Stretched to its box, with the line kept the same width. -->
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline :points="points" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
    </svg>
  </template>
</template>
