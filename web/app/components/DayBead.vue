<script setup lang="ts">
const props = defineProps<{
  day: YearDay
  r: number
}>()

function spot(turn: number): string {
  return `${(Math.sin(turn) * props.r).toFixed(2)} ${(-Math.cos(turn) * props.r).toFixed(2)}`
}

// A day with two kinds of training is a bead in two colours, each as large as its time.
const slices = computed(() => {
  let turn = 0
  return props.day.parts.map((part) => {
    const from = turn
    turn += part.seconds / props.day.seconds * 2 * Math.PI
    const isLarge = turn - from > Math.PI ? 1 : 0
    return { kind: part.kind, path: `M0 0L${spot(from)}A${props.r} ${props.r} 0 ${isLarge} 1 ${spot(turn)}Z` }
  })
})
const only = computed(() => props.day.parts.length === 1 ? props.day.parts[0] : undefined)
</script>

<template>
  <g>
    <!-- A rim in the colour of the page keeps the bead free of the string. -->
    <circle
      :r="r + 1.5"
      class="fill-(--ui-bg)"
    />
    <circle
      v-if="only !== undefined"
      :r="r"
      :class="KIND_FILLS[only.kind]"
    />
    <template v-else>
      <path
        v-for="slice in slices"
        :key="slice.kind"
        :d="slice.path"
        class="stroke-(--ui-bg)"
        :class="KIND_FILLS[slice.kind]"
      />
    </template>
  </g>
</template>
