<script setup lang="ts">
defineProps<{
  totals: RunTotals
  today: string
}>()
</script>

<template>
  <dl class="flex justify-between gap-x-2 text-sm whitespace-nowrap sm:justify-start sm:gap-x-8">
    <div>
      <dt class="text-muted max-[340px]:text-xs">
        This week
      </dt>
      <dd class="figure">
        {{ formatKm(totals.week_m) }}
      </dd>
    </div>
    <div>
      <dt class="text-muted max-[340px]:text-xs">
        {{ formatDate(today, { year: 'numeric' }) }}
      </dt>
      <dd class="figure">
        {{ formatKm(totals.year_m, 0) }}
      </dd>
    </div>
    <div v-if="totals.since !== null">
      <dt class="text-muted max-[340px]:text-xs">
        Since {{ formatDate(totals.since, { year: 'numeric' }) }}
      </dt>
      <dd class="figure">
        {{ formatKm(totals.all_m, 0) }}
      </dd>
    </div>
    <div>
      <dt class="text-muted max-[340px]:text-xs">
        Longest run
      </dt>
      <dd class="figure">
        {{ formatKm(totals.longest_m) }}
      </dd>
    </div>
  </dl>
</template>
