<script setup lang="ts">
// The hours at which I start, under the sun and the moon.
const props = defineProps<{
  hours: number[]
}>()

const SUNRISE = 6
const SUNSET = 18

const pointed = ref<number>()

const most = computed(() => Math.max(1, ...props.hours))
const favourite = computed(() => props.hours.indexOf(most.value))
const shown = computed(() => pointed.value === undefined ? favourite.value : pointed.value)

const text = computed(() => {
  const count = Number(props.hours[shown.value])
  const time = `${clock(shown.value)} to ${clock(shown.value + 1)}`
  return pointed.value === undefined ? `mostly ${time}` : `${time}: ${activityCount(count)}`
})

function clock(hour: number): string {
  return `${String(hour % 24).padStart(2, '0')}:00`
}
</script>

<template>
  <section class="flex min-h-0 flex-col gap-2">
    <h2 class="flex items-baseline gap-2">
      Start time
      <span class="font-sans text-sm font-normal text-muted tabular-nums">{{ text }}</span>
    </h2>
    <div
      class="sky relative grid min-h-0 flex-1 grid-cols-24 items-end overflow-hidden rounded-md px-1"
      role="img"
      :aria-label="`Activities by the hour they started: ${text}`"
      @pointerleave="pointed = undefined"
    >
      <UIcon
        name="i-lucide-moon"
        class="absolute top-2.5 left-[6%] size-4 text-muted"
      />
      <UIcon
        name="i-lucide-sun"
        class="absolute top-2.5 left-1/2 size-5 -translate-x-1/2 text-highlighted"
      />
      <UIcon
        name="i-lucide-moon"
        class="absolute top-2.5 right-[6%] size-4 text-muted"
      />
      <span
        v-for="(count, hour) in hours"
        :key="hour"
        class="relative flex h-full items-end px-px pt-8"
        @pointerenter="pointed = hour"
      >
        <span
          class="bar block w-full rounded-t-xs transition-colors"
          :class="hour === shown ? 'bg-(--ui-text-highlighted)' : 'bg-(--ui-text-dimmed)'"
          :style="{ height: count === 0 ? '2px' : `${count / most * 100}%`, animationDelay: `${hour * 20}ms` }"
        />
      </span>
    </div>
    <div class="flex justify-between text-xs text-muted tabular-nums">
      <span>0</span><span>{{ SUNRISE }}</span><span>12</span><span>{{ SUNSET }}</span><span>24</span>
    </div>
  </section>
</template>

<style scoped>
/* Night on both sides, and day in the middle. */
.sky {
  background: linear-gradient(
    to right,
    var(--ui-bg-accented) 20%,
    var(--ui-bg-muted) 32%,
    var(--ui-bg-muted) 68%,
    var(--ui-bg-accented) 80%
  );
}

@media (prefers-reduced-motion: no-preference) {
  .bar {
    animation: rise 500ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
    transform-origin: bottom;
  }
}

@keyframes rise {
  from { transform: scaleY(0); }
}
</style>
