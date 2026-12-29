<script setup lang="ts">
const props = defineProps<{
  sport: string
  // Rests after a few seconds. Pointing at the row or column starts it too.
  moving?: boolean
  // Goes on until something is finished.
  endless?: boolean
}>()

const figure = computed(() => figureOf(props.sport))
</script>

<template>
  <svg
    viewBox="0 0 32 32"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="overflow-visible"
    :class="{ moving, endless }"
    aria-hidden="true"
  >
    <circle
      :cx="figure.head.x"
      :cy="figure.head.y"
      r="3.1"
      fill="currentColor"
      stroke="none"
    />
    <path
      v-for="part in figure.parts"
      :key="part.d"
      :d="part.d"
      :stroke-width="part.pen"
      :class="part.move"
      :style="{ 'transformOrigin': part.joint, '--turn': `${part.turn}deg` }"
    />
  </svg>
</template>

<style scoped>
path {
  transform-box: view-box;
}

/* One movement takes --beat, for a drawing that knows the real rhythm. */
@media (prefers-reduced-motion: no-preference) {
  .moving path,
  .group:hover path {
    animation: var(--beat, 720ms) ease-in-out 6;
  }

  .moving .swing,
  .group:hover .swing {
    animation-name: swing;
  }

  .moving .press,
  .group:hover .press {
    animation-name: press;
    animation-duration: 1400ms;
    animation-iteration-count: 3;
  }

  .moving .lift,
  .group:hover .lift {
    animation-name: lift;
    animation-duration: 1400ms;
    animation-iteration-count: 3;
  }

  .moving .rope,
  .group:hover .rope {
    animation-name: rope;
  }

  .moving .spin,
  .group:hover .spin {
    animation-name: spin;
    animation-timing-function: linear;
  }

  .moving.endless path {
    animation-iteration-count: infinite;
  }
}

@keyframes swing {
  50% { transform: rotate(var(--turn)); }
}

@keyframes press {
  50% { transform: scaleY(0.45); }
}

/* As far as the hands go down in press. */
@keyframes lift {
  50% { transform: translateY(6px); }
}

@keyframes rope {
  50% { transform: scaleY(-0.8); }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
