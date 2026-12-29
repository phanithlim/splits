<script setup lang="ts">
// Someone runs while Splits waits. The lane moves under the athlete, so the wait has no fake percentage.
const props = withDefaults(defineProps<{
  text: string
  sport?: string
}>(), { sport: 'Run' })

// Those who stay in one place, like with a rope, stand on a floor that does not move.
const isMoving = computed(() => /run|walk|hike|cycl|bike|ride/i.test(props.sport))
</script>

<template>
  <div
    role="status"
    class="waiting flex flex-col items-center gap-3 text-center text-sm text-muted"
  >
    <div
      class="w-64 max-w-full"
      aria-hidden="true"
    >
      <SportFigure
        :sport="sport"
        moving
        endless
        class="mx-auto size-20 text-highlighted"
      />
      <template v-if="isMoving">
        <span class="lane mt-1 block h-1 rounded-full" />
        <span class="lane far mt-2 block h-0.5 rounded-full opacity-50" />
      </template>
      <span
        v-else
        class="floor mt-1 block h-1 rounded-full bg-run"
      />
    </div>
    <p>{{ text }}</p>
  </div>
</template>

<style scoped>
.lane {
  background: repeating-linear-gradient(90deg, var(--run) 0 24px, transparent 24px 40px);
  mask-image: linear-gradient(90deg, transparent, black 25% 75%, transparent);
}

.far {
  background: repeating-linear-gradient(90deg, var(--ui-text-dimmed) 0 12px, transparent 12px 40px);
}

.floor {
  mask-image: linear-gradient(90deg, transparent, black 35% 65%, transparent);
}

/* A fast answer never shows it. */
.waiting {
  animation: appear 200ms 250ms backwards;
}

@media (prefers-reduced-motion: no-preference) {
  .lane {
    animation: pass 420ms linear infinite;
  }

  .far {
    animation-duration: 840ms;
  }
}

@keyframes pass {
  to { background-position-x: -40px; }
}

@keyframes appear {
  from { opacity: 0; }
}
</style>
