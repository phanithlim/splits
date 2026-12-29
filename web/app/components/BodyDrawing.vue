<script setup lang="ts">
interface BodySide {
  view_box: string
  parts: { muscle: string, paths: string[] }[]
}

const props = defineProps<{
  sex: Profile['sex']
  work: MuscleWork[]
  // With a chosen exercise, only its muscles are coloured.
  exercise?: Exercise
  muscle?: string
}>()

const emit = defineEmits<{
  point: [muscle: string | undefined]
  choose: [muscle: string]
}>()

const body = shallowRef<{ front: BodySide, back: BodySide }>()

// Each drawing is 50 KB, so only the one that is shown is loaded.
watch(() => props.sex, async (sex) => {
  if (sex === 'female') {
    const file = await import('~/assets/body/female.json')
    body.value = file.default
  } else {
    const file = await import('~/assets/body/male.json')
    body.value = file.default
  }
}, { immediate: true })

// The body starts grey, and the trained muscles fill with colour.
const isColoured = ref(false)
watch(body, () => requestAnimationFrame(() => requestAnimationFrame(() => {
  isColoured.value = true
})))

const sides = computed(() => {
  if (body.value === undefined) {
    return []
  }
  return [{ name: 'Front', ...body.value.front }, { name: 'Back', ...body.value.back }]
})
const mostSets = computed(() => Math.max(1, ...props.work.map(work => work.main)))

// Between 0 and 100: how strongly a part is coloured.
function strength(muscle: string): number {
  if (!isColoured.value) {
    return 0
  }
  if (props.exercise !== undefined) {
    const muscles = props.exercise.muscles
    if (muscles === undefined) {
      return 0
    }
    if (muscles.main.includes(muscle)) {
      return 100
    }
    return muscles.also.includes(muscle) ? 35 : 0
  }
  const work = props.work.find(candidate => candidate.muscle === muscle)
  if (work === undefined) {
    return 0
  }
  return work.main === 0 ? 25 : 45 + Math.round(work.main / mostSets.value * 55)
}

function fill(muscle: string): string {
  return `color-mix(in oklab, var(--strength) ${strength(muscle)}%, var(--ui-bg-accented))`
}
</script>

<template>
  <div class="flex justify-center gap-2">
    <figure
      v-for="side in sides"
      :key="side.name"
      class="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <svg
        :viewBox="side.view_box"
        class="min-h-0 w-full flex-1"
        role="img"
        :aria-label="`${side.name} of the body with the trained muscles`"
        @pointerleave="emit('point', undefined)"
      >
        <g
          v-for="part in side.parts"
          :key="part.muscle"
          class="part"
          :class="{ 'cursor-pointer': strength(part.muscle) > 0, 'opacity-30': muscle !== undefined && muscle !== part.muscle }"
          :style="{ fill: fill(part.muscle) }"
          @pointerenter="emit('point', strength(part.muscle) > 0 ? part.muscle : undefined)"
          @click="strength(part.muscle) > 0 && emit('choose', part.muscle)"
        >
          <path
            v-for="(path, index) in part.paths"
            :key="index"
            :d="path"
          />
        </g>
      </svg>
      <figcaption class="text-center text-xs text-muted">
        {{ side.name }}
      </figcaption>
    </figure>
  </div>
</template>

<style scoped>
.part {
  stroke: var(--ui-bg);
  stroke-width: 3;
  transition: fill 400ms, opacity 200ms;
}
</style>
