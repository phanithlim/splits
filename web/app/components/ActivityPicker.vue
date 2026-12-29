<script setup lang="ts">
// What I did in the last 12 months as small tiles, month by month.
const props = defineProps<{ recap: Recap }>()
const chosen = defineModel<string[]>({ required: true })

const months = computed(() => {
  const list: { month: string, name: string, activities: Activity[], ids: string[], km: number }[] = []
  for (const activity of props.recap.activities) {
    const month = activity.date.slice(0, 7)
    let last = list[list.length - 1]
    if (last === undefined || last.month !== month) {
      last = { month, name: formatDate(activity.date, { month: 'long', year: 'numeric' }), activities: [], ids: [], km: 0 }
      list.push(last)
    }
    last.activities.push(activity)
    last.ids.push(activity.id)
    last.km += Number(activity.distance_m) / 1000
  }
  return list
})

function hasAll(ids: string[]): boolean {
  return ids.every(id => chosen.value.includes(id))
}

function toggle(id: string) {
  if (chosen.value.includes(id)) {
    chosen.value = chosen.value.filter(other => other !== id)
  } else {
    chosen.value = [...chosen.value, id]
  }
}

function toggleMonth(ids: string[]) {
  const others = chosen.value.filter(id => !ids.includes(id))
  chosen.value = hasAll(ids) ? others : [...others, ...ids]
}
</script>

<template>
  <div class="space-y-6">
    <section
      v-for="month in months"
      :key="month.month"
    >
      <!-- The name stays in sight while its days pass by. -->
      <header class="sticky top-0 z-10 flex items-baseline gap-3 bg-default py-2">
        <h2>{{ month.name }}</h2>
        <p class="flex-1 text-sm text-muted tabular-nums">
          {{ countText(month.activities.length, wordsOf(month.activities.map(activity => activity.sport))) }}, {{ formatNumber(Math.round(month.km), 'km') }}
        </p>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          @click="toggleMonth(month.ids)"
        >
          {{ hasAll(month.ids) ? 'Take away' : 'Take all' }}
        </UButton>
      </header>
      <ul class="tiles">
        <li
          v-for="activity in month.activities"
          :key="activity.id"
        >
          <ActivityTile
            :activity="activity"
            :route="recapRoute(recap, activity.id)"
            :is-chosen="chosen.includes(activity.id)"
            class="w-full"
            @toggle="toggle(activity.id)"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.75rem, 1fr));
  gap: 0.5rem;
}
</style>
