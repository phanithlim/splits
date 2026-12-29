<script setup lang="ts">
defineProps<{
  activities: Activity[]
}>()

// The activity under the pointer, or empty.
const pointed = defineModel<string>({ required: true })

const opened = useOpened()
</script>

<template>
  <ul class="grid grid-cols-1 gap-x-6 text-left text-sm @[22rem]:grid-cols-2">
    <li
      v-for="activity in activities"
      :key="activity.id"
    >
      <NuxtLink
        :to="`/activities/${activity.id}`"
        class="group flex items-center gap-2 rounded-sm px-1 py-0.5 hover:bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        @pointerenter="pointed = activity.id"
        @pointerleave="pointed = ''"
        @focus="pointed = activity.id"
        @blur="pointed = ''"
        @click="opened = activity"
      >
        <SportFigure
          :sport="activity.sport"
          class="size-5 shrink-0"
          :class="[KIND_TEXTS[activity.kind], { 'opened-figure': opened !== undefined && opened.id === activity.id }]"
        />
        <span class="shrink-0 text-muted">{{ formatDate(activity.date, { weekday: 'short' }) }}</span>
        <span class="min-w-0 flex-1 truncate">{{ activity.sport }}</span>
        <span class="shrink-0 font-semibold whitespace-nowrap text-highlighted tabular-nums">
          {{ activityAmount(activity) }}
        </span>
      </NuxtLink>
    </li>
  </ul>
</template>
