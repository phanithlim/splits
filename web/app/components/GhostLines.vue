<script setup lang="ts">
// Holds the place of a list of figures that is still on its way.
defineProps<{
  rows: number
}>()
</script>

<template>
  <div
    class="columns-2 gap-x-8"
    aria-hidden="true"
  >
    <span
      v-for="row in rows"
      :key="row"
      class="mb-2 block h-4 animate-pulse rounded-sm bg-elevated"
      :style="{ animationDelay: `${row * 90}ms` }"
    />
  </div>
</template>
