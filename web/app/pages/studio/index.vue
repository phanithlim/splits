<script setup lang="ts">
useHead({ title: 'Studio - Splits' })

// The server takes no more at once.
const MOST = 60
const ALL = 'All'

// All with a distance in the last 12 months.
const all = shallowRef<Recap>()
const travel = ref<Travel>()
const wholeYear = shallowRef<YearReview>()
const problem = ref('')
const chosen = ref<string[]>([])
// Until I choose one, it is the best for these runs.
const design = ref<DesignName>()

// What I do most is first.
const travels = computed(() => {
  const activities = all.value === undefined ? [] : all.value.activities
  const found = (Object.keys(TRAVELS) as Travel[]).map(name => ({ travel: name, count: onlyTravel(activities, name).length }))
  return found.filter(entry => entry.count > 0).sort((one, other) => other.count - one.count).map(entry => entry.travel)
})
const travelNames = computed(() => [...travels.value.map(name => TRAVELS[name].name), ALL])
const travelName = computed({
  get: () => travel.value === undefined ? ALL : TRAVELS[travel.value].name,
  set: (name) => {
    travel.value = travels.value.find(candidate => TRAVELS[candidate].name === name)
    chooseLatest()
  }
})
const words = computed(() => travel.value === undefined ? TRAVELS.other : TRAVELS[travel.value])

const recap = computed<Recap | undefined>(() => all.value === undefined ? undefined : { ...all.value, activities: onlyTravel(all.value.activities, travel.value) })
const review = computed<YearReview | undefined>(() => {
  const year = wholeYear.value === undefined ? undefined : yearOfTravel(wholeYear.value, travel.value)
  return year === undefined || year.activities.length === 0 ? undefined : year
})

function chooseLatest() {
  const [latest] = recap.value === undefined ? [] : recap.value.activities
  chosen.value = latest === undefined ? [] : [latest.id]
}

const picks = computed(() => recap.value === undefined ? [] : picksOf(recap.value, review.value))
// The same runs can also be chosen one by one.
const pick = computed(() => picks.value.find(candidate => candidate.ids.length === chosen.value.length && candidate.ids.every(id => chosen.value.includes(id))))
const runs = computed(() => recap.value === undefined ? [] : recap.value.activities.filter(run => chosen.value.includes(run.id)))
const kilometres = computed(() => runs.value.reduce((sum, run) => sum + Number(run.distance_m), 0) / 1000)

const card = computed<StudioCard | undefined>(() => {
  const [first] = runs.value
  if (recap.value === undefined || first === undefined) {
    return undefined
  }
  if (pick.value !== undefined && pick.value.year !== undefined && review.value !== undefined) {
    return yearCard(review.value, { ...recap.value, activities: runs.value })
  }
  const together = recapCard({ ...recap.value, activities: runs.value }, pick.value === undefined ? undefined : pick.value.days)
  return runs.value.length === 1 ? { ...together, title: first.sport } : together
})
// A map is nothing without its streets, and those are read in the editor.
const designs = computed<DesignName[]>(() => card.value === undefined ? [] : designsFor(card.value).filter(name => name !== 'map'))
const shown = computed<DesignName>(() => {
  const [first = 'split'] = designs.value
  return design.value !== undefined && designs.value.includes(design.value) ? design.value : first
})
const scene = computed<StudioScene | undefined>(() => {
  return card.value === undefined ? undefined : { card: card.value, choices: firstChoices(card.value, shown.value), streets: null }
})
const isTooMany = computed(() => chosen.value.length > MOST && (pick.value === undefined || pick.value.year === undefined))

const address = computed(() => {
  const [first] = chosen.value
  const sport = `sport=${travel.value === undefined ? 'all' : travel.value}&`
  if (pick.value !== undefined && pick.value.year !== undefined) {
    return `/studio/year/${pick.value.year}?${sport}design=${shown.value}`
  }
  if (chosen.value.length === 1) {
    return `/studio/activity/${first}?design=${shown.value}`
  }
  if (pick.value !== undefined && pick.value.days !== undefined) {
    return `/studio/recap?from=${pick.value.days.from}&until=${pick.value.days.until}&${sport}design=${shown.value}`
  }
  return `/studio/recap?ids=${chosen.value.join(',')}&design=${shown.value}`
})

function turnTo(step: number) {
  const { length } = designs.value
  const next = designs.value[(designs.value.indexOf(shown.value) + step + length) % length]
  if (next !== undefined) {
    design.value = next
  }
}

onMounted(async () => {
  try {
    const found = await callApi<Recap>('GET', '/api/v1/recap')
    if (found.activities.length > 0) {
      wholeYear.value = await callApi<YearReview>('GET', '/api/v1/year-review')
    }
    all.value = { ...found, activities: onlyTravel(found.activities, undefined) }
    travel.value = travels.value[0]
    chooseLatest()
  } catch (error) {
    problem.value = errorMessage(error)
  }
})
</script>

<template>
  <div class="flex flex-col lg:h-full lg:min-h-120">
    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="soft"
      class="shrink-0"
    />
    <LoadingLane
      v-else-if="recap === undefined"
      text="Looking for your training"
      class="m-auto"
    />
    <p
      v-else-if="recap.activities.length === 0"
      class="m-auto text-muted"
    >
      There is nothing with a distance in the last 12 months. Import your history on the Overview page first.
    </p>
    <div
      v-else
      class="flex min-h-0 flex-1 flex-col gap-x-14 gap-y-4 lg:flex-row"
    >
      <div class="flex min-h-0 min-w-0 flex-col gap-3 lg:flex-1">
        <div class="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1>Studio</h1>
          <SmallTabs
            v-if="travels.length > 1"
            v-model="travelName"
            :names="travelNames"
            label="Kind of exercise"
          />
        </div>
        <div
          role="group"
          aria-label="Quick choice"
          class="-mx-4 flex shrink-0 scrollbar-none gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <UButton
            v-for="candidate in picks"
            :key="candidate.name"
            size="sm"
            class="shrink-0 rounded-full px-3"
            :color="pick === candidate ? 'primary' : 'neutral'"
            :variant="pick === candidate ? 'solid' : 'soft'"
            :aria-pressed="pick === candidate"
            @click="chosen = candidate.ids"
          >
            {{ candidate.name }}
          </UButton>
        </div>
        <ActivityPicker
          v-model="chosen"
          :recap="recap"
          class="min-h-0 flex-1 lg:scroll-panel"
        />
      </div>

      <!-- On a phone it is a bar at the bottom, always in reach. -->
      <div class="preview sticky -bottom-4 z-20 -mx-4 -mb-4 flex shrink-0 items-center gap-3 bg-elevated px-4 py-3 lg:static lg:m-0 lg:flex-col lg:gap-4 lg:bg-transparent lg:p-0">
        <template v-if="scene !== undefined">
          <NuxtLink
            :to="address"
            class="picture shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            aria-label="Open this picture"
          >
            <StudioCanvas
              :scene="scene"
              :pixels="640"
              is-lively
              class="size-full rounded-sm lg:rounded-lg"
              :class="{ 'see-through': shown === 'sticker' }"
            />
          </NuxtLink>
          <div class="flex min-w-0 flex-1 flex-col gap-2 lg:w-full lg:flex-none lg:gap-3">
            <div class="flex items-center justify-between gap-1">
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-chevron-left"
                aria-label="Template before"
                @click="turnTo(-1)"
              />
              <span class="truncate text-sm font-medium text-highlighted">{{ designOf(shown).name }}</span>
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-chevron-right"
                aria-label="Next template"
                @click="turnTo(1)"
              />
            </div>
            <UButton
              :to="address"
              :disabled="isTooMany"
              block
              size="lg"
              trailing-icon="i-lucide-arrow-right"
            >
              {{ isTooMany ? `${MOST} at once are the most` : `Use ${countText(chosen.length, words)}, ${kilometres.toFixed(1)} km` }}
            </UButton>
          </div>
        </template>
        <p
          v-else
          class="m-auto py-4 text-sm text-muted"
        >
          Choose one to see its picture.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.picture {
  height: 6.5rem;
  aspect-ratio: 9 / 16;
}

@media (min-width: 64rem) {
  .preview {
    /* As large as the page is high, with room for the buttons under it. */
    --high: min(100dvh - 11rem, 46rem);
    width: calc(var(--high) * 9 / 16);
  }

  .picture {
    width: 100%;
    height: var(--high);
  }
}
</style>
