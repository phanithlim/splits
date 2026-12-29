<script setup lang="ts">
defineProps<{
  date: string
  activities: Activity[]
  isFuture: boolean
}>()
</script>

<template>
  <div class="pointer-events-none absolute z-10 rounded-md bg-elevated px-3 py-2 text-center whitespace-nowrap shadow-lg ring ring-accented">
    <span class="block text-xs text-muted">{{ formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' }) }}</span>
    <span
      v-for="activity in activities"
      :key="activity.id"
      class="figure mt-0.5 flex items-center gap-2"
    >
      <SportFigure
        :sport="activity.sport"
        class="size-6 shrink-0"
        :class="KIND_TEXTS[activity.kind]"
      />
      {{ activityAmount(activity) }}
    </span>
    <span
      v-if="activities.length === 0"
      class="text-sm"
    >{{ isFuture ? 'still to come' : 'rest' }}</span>
  </div>
</template>
