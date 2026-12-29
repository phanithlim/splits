<script setup lang="ts">
const props = defineProps<{ route: Spot[] }>()

const BOX = { x: 12, y: 12, width: 176, height: 176 }

const line = computed(() => routeLine(props.route, fitRoute(props.route, BOX)).map(spot => `${spot.x.toFixed(1)},${spot.y.toFixed(1)}`).join(' '))
</script>

<template>
  <svg
    viewBox="0 0 200 200"
    aria-hidden="true"
  >
    <polyline
      :points="line"
      fill="none"
      stroke="currentColor"
      stroke-width="11"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
