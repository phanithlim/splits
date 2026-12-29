<script setup lang="ts">
const props = defineProps<{
  review: YearReview
}>()

// Pointing at a medal shows its days in the drawing of the year.
const marked = defineModel<DayRange | undefined>('marked')
const opened = useOpened()

const medals = computed(() => yearMedals(props.review))

async function choose(medal: YearMedal) {
  marked.value = medal.range
  if (medal.activity !== undefined) {
    opened.value = medal.activity
    await navigateTo(`/activities/${medal.activity.id}`)
  }
}
</script>

<template>
  <!-- Side by side on a phone, and hanging in a column where the page has two sides. -->
  <ul class="grid grid-cols-3 lg:grid-cols-1 lg:grid-rows-3 lg:gap-y-2">
    <li
      v-for="(medal, index) in medals"
      :key="medal.name"
      class="min-h-0"
    >
      <button
        type="button"
        class="swing flex h-full w-full flex-col items-center gap-x-6 rounded-md text-center lg:flex-row lg:text-left focus-visible:outline-2 focus-visible:outline-primary"
        :class="{ 'cursor-pointer': medal.activity !== undefined }"
        :style="{ animationDelay: `${200 + index * 120}ms` }"
        @pointerenter="marked = medal.range"
        @pointerleave="marked = undefined"
        @focus="marked = medal.range"
        @blur="marked = undefined"
        @click="choose(medal)"
      >
        <svg
          viewBox="0 0 100 128"
          class="h-32 shrink-0 lg:h-full lg:max-h-44"
          aria-hidden="true"
        >
          <path
            :d="MEDAL_RIBBONS[0]"
            :class="KIND_FILLS[medal.ribbon]"
          />
          <path
            :d="MEDAL_RIBBONS[1]"
            :class="KIND_FILLS[medal.ribbon]"
            class="brightness-75"
          />
          <circle
            cx="50"
            cy="84"
            r="43"
            fill="#e6b53c"
          />
          <circle
            cx="50"
            cy="84"
            r="36.5"
            fill="none"
            stroke="#a87a12"
            stroke-width="1.5"
          />
          <text
            x="50"
            y="78"
            text-anchor="middle"
            dominant-baseline="central"
            class="value"
          >{{ medal.value }}</text>
          <text
            x="50"
            y="105"
            text-anchor="middle"
            class="unit"
          >{{ medal.unit }}</text>
        </svg>
        <span class="mt-1.5 lg:mt-6">
          <span class="block text-sm font-semibold text-highlighted lg:figure">{{ medal.name }}</span>
          <span class="block text-xs lg:text-sm">{{ medal.when }}</span>
          <span class="block text-xs text-muted lg:text-sm">{{ medal.more }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
/* Gold is gold in light and dark. */
.value {
  font: 700 27px var(--font-display);
  fill: #33260a;
}

.unit {
  font: 500 11.5px var(--font-sans);
  fill: #33260a;
}

/* The medals swing once, as if just hung up. */
@media (prefers-reduced-motion: no-preference) {
  .swing svg {
    transform-origin: top;
    transition: rotate 300ms cubic-bezier(0.3, 1.6, 0.5, 1);
  }

  .swing:hover svg {
    rotate: 4deg;
  }

  .swing {
    animation: hang 900ms cubic-bezier(0.3, 1.4, 0.5, 1) backwards;
    transform-origin: top;
  }
}

@keyframes hang {
  from {
    opacity: 0;
    transform: rotate(14deg);
  }
}
</style>
