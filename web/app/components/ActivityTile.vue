<script setup lang="ts">
// One activity to choose: its route when Splits has it, or else its athlete.
const props = defineProps<{
  activity: Activity
  route: Spot[]
  isChosen: boolean
}>()
defineEmits<{ toggle: [] }>()

const day = computed(() => formatDate(props.activity.date, { weekday: 'short', day: 'numeric' }))
</script>

<template>
  <button
    type="button"
    class="relative flex aspect-square cursor-pointer flex-col items-center justify-between rounded-lg p-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    :class="isChosen ? 'bg-primary text-inverted' : 'bg-elevated/60 hover:bg-elevated'"
    :aria-pressed="isChosen"
    :aria-label="`${activity.sport}, ${day}, ${activityAmount(activity)}`"
    @click="$emit('toggle')"
  >
    <RouteShape
      v-if="route.length > 1"
      :route="route"
      class="min-h-0 w-full flex-1"
      :class="{ 'text-run': !isChosen }"
    />
    <SportFigure
      v-else
      :sport="activity.sport"
      class="min-h-0 w-full flex-1 p-1.5"
      :class="{ 'text-run': !isChosen }"
    />
    <span class="flex w-full items-baseline justify-between gap-1 text-xs">
      <span :class="{ 'text-muted': !isChosen }">{{ day }}</span>
      <span
        class="font-display text-sm font-semibold tabular-nums"
        :class="{ 'text-highlighted': !isChosen }"
      >{{ (Number(activity.distance_m) / 1000).toFixed(1) }}</span>
    </span>
    <span
      v-if="isChosen"
      class="absolute top-1.5 right-1.5 grid size-4.5 place-items-center rounded-full bg-default text-primary"
    >
      <UIcon
        name="i-lucide-check"
        class="size-3"
      />
    </span>
  </button>
</template>
