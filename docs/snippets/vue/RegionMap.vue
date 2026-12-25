<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EntityView } from '@ifloom/engine'
import { runner, view } from './runner.ts'

// The region the player has chosen: your UI's to remember, never the save's.
const chosen = ref('')
const streets = computed(() => view.value.entities.find((kind) => kind.id === 'street')?.entries ?? [])
const street = computed(() => streets.value.find((entry) => entry.ref === chosen.value))

const regulars = (entry: EntityView) => entry.stats.find((stat) => stat.key === 'regulars')
const share = (entry: EntityView) => {
  const stat = regulars(entry)
  return stat ? (stat.value - stat.min) / (stat.max - stat.min) : 0
}
// The hint is as content wrote it, so check it's an outline before using it.
const outline = (entry: EntityView) => (typeof entry.ui?.region === 'string' ? entry.ui.region : '')
</script>

<template>
  <svg viewBox="0 0 100 100">
    <!-- A button for the keyboard and a screen reader too, which says what the colour does. -->
    <path
      v-for="entry in streets"
      :key="entry.ref"
      :d="outline(entry)"
      :fill="`rgb(40 90 60 / ${0.15 + share(entry) * 0.85})`"
      stroke="currentColor"
      vector-effect="non-scaling-stroke"
      role="button"
      tabindex="0"
      :aria-label="`${entry.name}: ${regulars(entry)?.label} ${regulars(entry)?.text}`"
      @click="chosen = entry.ref"
      @keydown.enter="chosen = entry.ref"
    />
  </svg>
  <template v-if="street">
    <h3>{{ street.name }}</h3>
    <p v-for="stat in street.stats" :key="stat.key">{{ stat.label }} {{ stat.text }}</p>
    <button v-for="action in street.actions" :key="action.id" :disabled="Boolean(action.disabled)" @click="runner.apply(action.command)">
      {{ action.label }}
    </button>
  </template>
</template>
