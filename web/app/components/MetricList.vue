<script setup lang="ts">
defineProps<{
  metrics: Metric[]
}>()
</script>

<template>
  <dl class="text-sm">
    <div
      v-for="metric in metrics"
      :key="metric.label"
      class="flex flex-wrap items-baseline justify-between gap-x-3 py-0.5"
    >
      <dt class="text-muted">
        {{ metric.label }}
      </dt>
      <dd class="ml-auto font-semibold text-highlighted">
        {{ metric.value }}
      </dd>
    </div>
  </dl>
</template>
