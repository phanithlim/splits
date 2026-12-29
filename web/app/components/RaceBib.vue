<script setup lang="ts">
defineProps<{
  best: PersonalBest
}>()
</script>

<template>
  <!-- A paper bib stays light in dark mode. -->
  <div class="relative overflow-hidden rounded-sm bg-[#fbfaf5] pb-1.5 text-center text-[#1d1f21] ring-1 ring-black/15">
    <p class="truncate bg-[#d2451e] px-3 text-xs leading-5 font-semibold text-white">
      {{ best.name === 'Half marathon' ? 'Half' : best.name }}
    </p>
    <span class="absolute top-1.75 left-1.5 size-1.5 rounded-full bg-default" />
    <span class="absolute top-1.75 right-1.5 size-1.5 rounded-full bg-default" />
    <p class="mt-1 font-display text-lg leading-tight font-bold tabular-nums">
      {{ formatClock(best.time_s) }}
    </p>
    <p class="text-xs text-[#55595d]">
      {{ formatDate(best.date, { day: 'numeric', month: 'short' }) }}
    </p>
  </div>
</template>
