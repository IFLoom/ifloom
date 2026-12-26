<script setup lang="ts">
import { computed } from 'vue'
import type { RenderedChoice } from '@ifloom/engine'
import { runner, view } from './runner.ts'

// What's under way, then the project being planned, or the ones on offer while nothing is.
const projects = computed(() => view.value.plugins.projects)
const plan = computed(() => projects.value?.plan)
const send = (button: RenderedChoice) => runner.apply(button.command)
</script>

<template>
  <section v-for="project in projects?.running" :key="project.key">
    <h3>{{ project.name }}<template v-if="project.on">: {{ project.on.name }}</template></h3>
    <p>{{ project.who.map((one) => one.name).join(', ') }}, {{ project.left }} of {{ project.turns }} turns to go</p>
    <button @click="send(project.cancel)">{{ project.cancel.label }}</button>
  </section>
  <section v-if="plan">
    <h3>{{ plan.name }}<template v-if="plan.on">: {{ plan.on.name }}</template></h3>
    <!-- Each person's button takes them on, or leaves them out once they're chosen. -->
    <button
      v-for="person in plan.people"
      :key="person.ref"
      :aria-pressed="person.picked"
      :disabled="Boolean(person.choice.disabled)"
      :title="person.choice.disabled"
      @click="send(person.choice)"
    >
      {{ person.name }}
    </button>
    <p v-if="plan.chance !== null">{{ plan.chance }}% chance</p>
    <button :disabled="Boolean(plan.start.disabled)" :title="plan.start.disabled" @click="send(plan.start)">{{ plan.start.label }}</button>
    <button @click="send(plan.cancel)">{{ plan.cancel.label }}</button>
  </section>
  <template v-else>
    <section v-for="offer in projects?.offers" :key="offer.id">
      <h3>{{ offer.name }}</h3>
      <p>{{ offer.description }}</p>
      <!-- One button, or one for each entity it can be done on. -->
      <button
        v-for="button in offer.plan ? [offer.plan] : offer.targets.map((target) => target.plan)"
        :key="button.label"
        :disabled="Boolean(button.disabled)"
        :title="button.disabled"
        @click="send(button)"
      >
        {{ button.label }}
      </button>
    </section>
  </template>
</template>
