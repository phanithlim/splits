<script setup lang="ts">
const props = defineProps<{
  sets: StrengthSet[]
  muscles: Record<string, Muscles>
}>()

// From a muscle that only helps to the one with the most sets, as in the drawing.
const SHADES = [25, 50, 75, 100]

const { profile, loadProfile } = useProfile()

const pointed = ref<GymChoice>()
const chosen = ref<GymChoice>()
// A clicked exercise or muscle stays until the next click.
const active = computed(() => chosen.value === undefined ? pointed.value : chosen.value)

const exercises = computed(() => groupExercises(props.sets, props.muscles))
const work = computed(() => countMuscles(exercises.value))
const mostSets = computed(() => Math.max(0, ...work.value.map(entry => entry.main)))
const mostReps = computed(() => Math.max(1, ...exercises.value.map(exercise => totalWidth(exercise.sets))))
const sex = computed(() => profile.value === undefined ? null : profile.value.sex)

const activeExercise = computed(() => {
  if (active.value === undefined || active.value.kind !== 'exercise') {
    return undefined
  }
  const name = active.value.name
  return exercises.value.find(exercise => exercise.name === name)
})
const activeMuscle = computed(() => {
  return active.value === undefined || active.value.kind !== 'muscle' ? undefined : active.value.name
})

function choose(choice: GymChoice) {
  const isSame = chosen.value !== undefined && chosen.value.kind === choice.kind && chosen.value.name === choice.name
  chosen.value = isSame ? undefined : choice
}

function pointMuscle(muscle: string | undefined) {
  pointed.value = muscle === undefined ? undefined : { kind: 'muscle', name: muscle }
}

function isDimmed(exercise: Exercise): boolean {
  if (activeExercise.value !== undefined) {
    return exercise !== activeExercise.value
  }
  if (activeMuscle.value === undefined) {
    return false
  }
  if (exercise.muscles === undefined) {
    return true
  }
  return ![...exercise.muscles.main, ...exercise.muscles.also].includes(activeMuscle.value)
}

function muscleText(exercise: Exercise): string {
  if (exercise.muscles === undefined) {
    return 'Muscles not known'
  }
  const main = exercise.muscles.main.map(muscleName)
  const also = exercise.muscles.also.map(muscleName)
  if (also.length === 0) {
    return main.join(', ')
  }
  return `${main.join(', ')}, helped by ${also.join(', ').toLowerCase()}`
}

function liftedText(exercise: Exercise): string {
  const lifted = liftedKg([exercise])
  return lifted === null ? '' : formatNumber(Math.round(lifted), 'kg')
}

function setsText(entry: MuscleWork): string {
  return entry.main === 0 ? 'helps' : plural(entry.main, 'set')
}

onMounted(async () => {
  try {
    await loadProfile()
  } catch (error) {
    // The male drawing is shown when the profile cannot be read.
    console.error(error)
  }
})
</script>

<template>
  <div
    class="grid gap-8 lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10"
    @keydown.esc="chosen = undefined"
  >
    <section class="flex flex-col gap-3 lg:min-h-0">
      <div class="flex items-baseline justify-between gap-4">
        <h2>Muscles</h2>
        <p class="flex items-center gap-2 text-xs text-muted">
          helps
          <span
            class="flex"
            aria-hidden="true"
          >
            <span
              v-for="shade in SHADES"
              :key="shade"
              class="h-2 w-4 first:rounded-l-full last:rounded-r-full"
              :style="{ background: `color-mix(in oklab, var(--strength) ${shade}%, var(--ui-bg-accented))` }"
            />
          </span>
          {{ plural(mostSets, 'set') }}
        </p>
      </div>
      <BodyDrawing
        :sex="sex"
        :work="work"
        :exercise="activeExercise"
        :muscle="activeMuscle"
        class="h-96 lg:h-auto lg:min-h-0 lg:flex-1"
        @point="pointMuscle"
        @choose="muscle => choose({ kind: 'muscle', name: muscle })"
      />
      <ul class="flex flex-wrap justify-center gap-x-1 gap-y-0.5 text-sm">
        <li
          v-for="entry in work"
          :key="entry.muscle"
        >
          <button
            type="button"
            class="rounded-md px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-strength"
            :class="activeMuscle === entry.muscle ? 'bg-strength text-white' : 'hover:bg-elevated'"
            :aria-pressed="chosen !== undefined && chosen.name === entry.muscle"
            @pointerenter="pointMuscle(entry.muscle)"
            @pointerleave="pointMuscle(undefined)"
            @focus="pointMuscle(entry.muscle)"
            @blur="pointMuscle(undefined)"
            @click="choose({ kind: 'muscle', name: entry.muscle })"
          >
            {{ entry.name }} <span :class="activeMuscle === entry.muscle ? '' : 'text-muted'">{{ setsText(entry) }}</span>
          </button>
        </li>
      </ul>
    </section>

    <section class="flex flex-col lg:min-h-0">
      <div class="flex items-baseline justify-between gap-4">
        <h2>Exercises</h2>
        <p class="text-xs text-muted">
          reps on top, kg below
        </p>
      </div>
      <ul class="-mx-2 mt-2 lg:min-h-0 lg:flex-1 lg:scroll-panel">
        <li
          v-for="exercise in exercises"
          :key="exercise.name"
          class="relative grid gap-x-4 gap-y-2 border-b border-default px-2 py-3 transition-[opacity,background-color] duration-200 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          :class="{ 'opacity-30': isDimmed(exercise), 'bg-elevated': activeExercise === exercise }"
          @pointerenter="pointed = { kind: 'exercise', name: exercise.name }"
          @pointerleave="pointed = undefined"
        >
          <div class="self-center">
            <button
              type="button"
              class="cover text-left text-sm font-semibold text-highlighted"
              :aria-pressed="chosen !== undefined && chosen.name === exercise.name"
              @focus="pointed = { kind: 'exercise', name: exercise.name }"
              @blur="pointed = undefined"
              @click="choose({ kind: 'exercise', name: exercise.name })"
            >
              {{ exercise.name }}
            </button>
            <p class="text-xs text-pretty text-muted">
              {{ muscleText(exercise) }}
            </p>
            <p class="text-xs font-semibold text-default tabular-nums">
              {{ liftedText(exercise) }}
            </p>
          </div>
          <SetBlocks
            :sets="exercise.sets"
            :most-reps="mostReps"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
/* The whole row reacts to a click, not only the name. */
.cover::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 0.375rem;
}

.cover:focus-visible {
  outline: none;
}

.cover:focus-visible::after {
  outline: 2px solid var(--strength);
}
</style>
