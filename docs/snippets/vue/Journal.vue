<script setup lang="ts">
import { view } from './runner.ts'

// What happened, newest first, with each date once above what was written then.
</script>

<template>
  <template v-if="view.plugins.journal">
    <h3>Journal</h3>
    <template v-for="(entry, at) in view.plugins.journal.entries" :key="entry.key">
      <h4 v-if="entry.when !== view.plugins.journal.entries[at - 1]?.when">{{ entry.when }}</h4>
      <strong v-if="entry.title">{{ entry.title }}</strong>
      <p>{{ entry.text }}</p>
    </template>
  </template>
</template>
