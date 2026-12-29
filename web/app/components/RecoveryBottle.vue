<script setup lang="ts">
const props = defineProps<{
  percent: number | null
  level: string | null
}>()

const TOP = 34
const BOTTOM = 116

const waterTop = computed(() => {
  if (props.percent === null) {
    return BOTTOM
  }
  return BOTTOM - (BOTTOM - TOP) * Math.min(props.percent, 100) / 100
})
</script>

<template>
  <section class="flex items-center justify-center gap-3 xl:gap-5">
    <svg
      viewBox="0 0 60 120"
      class="h-full max-h-32 min-h-0 shrink-0 lg:max-h-40 xl:max-h-48"
      aria-hidden="true"
    >
      <clipPath id="bottle">
        <path d="M12 34 Q12 30 18 28 H42 Q48 30 48 34 V54 Q43 60 48 66 V108 Q48 116 40 116 H20 Q12 116 12 108 V66 Q17 60 12 54 Z" />
      </clipPath>
      <g clip-path="url(#bottle)">
        <rect
          x="0"
          y="20"
          width="60"
          height="100"
          fill="var(--lane)"
        />
        <path
          class="water"
          d="M-60 0 Q-45 -4 -30 0 T0 0 T30 0 T60 0 T90 0 V100 H-60 Z"
          fill="var(--water)"
          :style="{ transform: `translateY(${waterTop}px)` }"
        />
      </g>
      <path
        d="M12 34 Q12 30 18 28 H42 Q48 30 48 34 V54 Q43 60 48 66 V108 Q48 116 40 116 H20 Q12 116 12 108 V66 Q17 60 12 54 Z M16 28 V20 Q16 17 19 17 H41 Q44 17 44 20 V28 M25 17 V9 Q25 5 30 5 T35 9 V17"
        fill="none"
        stroke="var(--ui-text-muted)"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </svg>
    <div>
      <h2>
        Recovery
      </h2>
      <p class="figure-large">
        {{ percent === null ? '—' : `${percent}%` }}
      </p>
      <p
        v-if="level !== null"
        class="text-sm text-muted"
      >
        {{ level }}
      </p>
    </div>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .water {
    transition: transform 700ms cubic-bezier(0.23, 1, 0.32, 1);
  }
}
</style>
