<script setup lang="ts">
import { view } from './runner.ts'

// What the rivals did as the last turn ended, as far as the player knows.
</script>

<template>
  <template v-if="view.plugins.rivals?.last.length">
    <h3>Meanwhile</h3>
    <p v-for="move in view.plugins.rivals.last" :key="move.key">{{ move.text }}</p>
  </template>
</template>
