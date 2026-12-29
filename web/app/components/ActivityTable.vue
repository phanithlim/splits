<script setup lang="ts">
const props = defineProps<{
  // Newest first.
  activities: Activity[]
  months: MonthTotal[]
  // The heading above the list already names the month.
  isOneMonth: boolean
}>()

interface Day {
  date: string
  activities: Activity[]
}

interface Month {
  total: MonthTotal
  days: Day[]
}

// A date is written once, also on days with more than one activity.
const months = computed(() => {
  const list: Month[] = []
  for (const total of props.months) {
    const days: Day[] = []
    for (const activity of props.activities) {
      if (activity.date.slice(0, 7) !== total.month) {
        continue
      }
      const day = days[days.length - 1]
      if (day !== undefined && day.date === activity.date) {
        day.activities.push(activity)
      } else {
        days.push({ date: activity.date, activities: [activity] })
      }
    }
    if (days.length > 0) {
      list.push({ total, days })
    }
  }
  return list
})

const opened = useOpened()

function isOpened(activity: Activity): boolean {
  return opened.value !== undefined && opened.value.id === activity.id
}

const longest = computed(() => Math.max(1, ...props.activities.map(activity => activity.duration_s)))
</script>

<template>
  <table class="w-full text-sm">
    <thead class="sticky top-0 z-20 h-9 bg-default text-left text-muted">
      <tr>
        <th class="w-18 font-medium sm:w-24">
          Day
        </th>
        <th class="hidden w-16 font-medium sm:table-cell">
          Start
        </th>
        <th class="font-medium">
          Sport
        </th>
        <td class="hidden lg:table-cell" />
        <th class="text-right font-medium">
          Time
        </th>
        <th class="pl-3 text-right font-medium">
          Distance
        </th>
        <th class="hidden pl-3 text-right font-medium sm:table-cell">
          Pace
        </th>
        <th class="hidden pl-3 text-right font-medium md:table-cell">
          Heart rate, bpm
        </th>
        <th class="hidden pl-3 text-right font-medium md:table-cell">
          Energy, kcal
        </th>
      </tr>
    </thead>
    <tbody
      v-for="month in months"
      :key="month.total.month"
    >
      <tr v-if="!isOneMonth">
        <th
          colspan="9"
          scope="rowgroup"
          class="sticky top-9 z-10 border-b border-accented bg-default pt-4 pb-1.5 text-left font-normal"
        >
          <span class="flex flex-wrap items-baseline justify-between gap-x-4">
            <span class="figure">{{ monthName(month.total.month) }}</span>
            <span class="text-muted">{{ activityTotals(month.total) }}</span>
          </span>
        </th>
      </tr>
      <template
        v-for="day in month.days"
        :key="day.date"
      >
        <tr
          v-for="(activity, index) in day.activities"
          :key="activity.id"
          class="group relative hover:bg-elevated/60"
          :class="{ 'border-t border-default': index === 0 }"
        >
          <th
            v-if="index === 0"
            :rowspan="day.activities.length"
            scope="rowgroup"
            class="bg-default py-1.5 text-left align-top font-normal whitespace-nowrap"
          >
            <span class="figure inline-block w-6 text-right">{{ Number(day.date.slice(8)) }}</span>
            <span class="ml-2 text-muted">{{ formatDate(day.date, { weekday: 'short' }) }}</span>
          </th>
          <td class="hidden text-muted tabular-nums sm:table-cell">
            {{ formatTimeOfDay(activity.started_at) }}
          </td>
          <td class="py-1.5 pr-3">
            <!-- The link covers the whole row. -->
            <NuxtLink
              :to="`/activities/${activity.id}`"
              class="flex items-center gap-2 font-medium text-highlighted after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-sm focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
              @click="opened = activity"
            >
              <SportFigure
                :sport="activity.sport"
                class="size-6 shrink-0"
                :class="[KIND_TEXTS[activity.kind], { 'opened-figure': isOpened(activity) }]"
              />
              <span :class="{ 'opened-name': isOpened(activity) }">{{ activity.sport }}</span>
            </NuxtLink>
          </td>
          <td class="hidden w-1/4 lg:table-cell">
            <span
              class="block h-2 grow-in rounded-r-sm"
              :class="KIND_COLOURS[activity.kind]"
              :style="{ width: `${activity.duration_s / longest * 100}%` }"
            />
          </td>
          <td class="text-right lg:w-20">
            {{ formatClock(activity.duration_s) }}
          </td>
          <td class="pl-3 text-right whitespace-nowrap">
            <template v-if="activity.sets !== null">
              {{ plural(activity.sets, 'set') }}
            </template>
            <template v-else-if="activity.jumps !== null">
              {{ formatNumber(activity.jumps) }} jumps
            </template>
            <template v-else>
              {{ formatKm(activity.distance_m, 2) }}
            </template>
          </td>
          <td class="hidden pl-3 text-right whitespace-nowrap sm:table-cell">
            {{ formatPaceOrSpeed(activity) }}
          </td>
          <td class="hidden pl-3 text-right whitespace-nowrap md:table-cell">
            {{ formatNumber(activity.avg_hr) }}
          </td>
          <td class="hidden pl-3 text-right whitespace-nowrap md:table-cell">
            {{ formatNumber(activity.calories) }}
          </td>
        </tr>
      </template>
    </tbody>
  </table>
</template>
