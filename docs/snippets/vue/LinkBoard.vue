<script setup lang="ts">
import { computed } from 'vue'
import { view } from './runner.ts'

// The staff and the dishes, evenly round a circle.
const cards = computed(() => {
  const entries = view.value.entities.filter((kind) => ['staff', 'dish'].includes(kind.id)).flatMap((kind) => kind.entries)
  return entries.map((entry, n) => {
    const angle = (n / entries.length) * 2 * Math.PI
    return { entry, x: 50 + 35 * Math.sin(angle), y: 50 - 35 * Math.cos(angle) }
  })
})
// A line for each link between two on the board, with its words.
const lines = computed(() =>
  cards.value.flatMap((from) =>
    from.entry.links.flatMap((link) =>
      link.entries.flatMap((far) => {
        const to = cards.value.find((card) => card.entry.ref === far.ref)
        const words = `${from.entry.name} · ${link.label}: ${far.name} ${far.stats.map((stat) => stat.text).join(', ')}`
        return to ? [{ key: `${link.id} ${from.entry.ref} ${far.ref}`, from, to, words }] : []
      }),
    ),
  ),
)
</script>

<template>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <line v-for="line in lines" :key="line.key" :x1="line.from.x" :y1="line.from.y" :x2="line.to.x" :y2="line.to.y" stroke="currentColor" />
    <text v-for="card in cards" :key="card.entry.ref" :x="card.x" :y="card.y" text-anchor="middle" font-size="4">{{ card.entry.name }}</text>
  </svg>
  <ul>
    <li v-for="line in lines" :key="line.key">{{ line.words }}</li>
  </ul>
</template>
