<script setup lang="ts">
// 30 seconds, at 60 places each.
const RACE_MS = 30_000
const STEPS = 1800

useHead({ title: 'Race my past self - Splits' })

const route = useRoute()
const found = ref<Rivals>()
const race = shallowRef<Race>()
const problem = ref('')
const past = ref<Activity>()
let mineTrack: Track | undefined

const { pointed, playing, toggleReplay, point } = useReplay(() => STEPS, RACE_MS)

const total = computed(() => race.value === undefined ? 0 : Math.max(race.value.mineTime, race.value.pastTime))
// Before it is played, the page shows the moment when the first one arrives.
const time = computed(() => {
  if (race.value === undefined) {
    return 0
  }
  return pointed.value === undefined ? Math.min(race.value.mineTime, race.value.pastTime) : pointed.value / (STEPS - 1) * total.value
})
const moment = computed(() => race.value === undefined ? undefined : raceMoment(race.value, time.value))
const place = computed(() => {
  if (pointed.value === undefined || moment.value === undefined) {
    return undefined
  }
  return Math.min(moment.value.mine.metres, moment.value.past.metres)
})

function shortDay(activity: Activity): string {
  return formatDate(activity.date, { day: 'numeric', month: 'short' })
}

// A place on the way is the time when the slower one is there.
function pointAt(metres: number | undefined) {
  if (metres === undefined || race.value === undefined) {
    point(undefined)
    return
  }
  const seconds = Math.max(raceSpot(race.value.mine, 'metres', metres).time, raceSpot(race.value.past, 'metres', metres).time)
  point(Math.round(seconds / total.value * (STEPS - 1)))
}

// Both files are saved already, so COROS is not asked.
async function readSaved(id: string): Promise<Track> {
  return await callApi<Track>('POST', `/api/v1/activities/${id}/track`)
}

async function choose(id: string) {
  if (found.value === undefined) {
    return
  }
  const rival = found.value.rivals.find(candidate => candidate.id === id)
  if (rival === undefined) {
    return
  }
  problem.value = ''
  try {
    if (mineTrack === undefined) {
      mineTrack = await readSaved(found.value.activity.id)
    }
    race.value = makeRace(mineTrack, await readSaved(id))
    past.value = rival
    await navigateTo({ query: { with: id } }, { replace: true })
  } catch (error) {
    problem.value = errorMessage(error)
  }
}

onMounted(async () => {
  try {
    found.value = await callApi<Rivals>('GET', `/api/v1/activities/${route.params.id}/rivals`)
  } catch (error) {
    problem.value = errorMessage(error)
    return
  }
  const { activity, rivals } = found.value
  const wanted = rivals.find(rival => rival.id === route.query.with)
  const fastest = finishOrder(activity, rivals).find(finisher => finisher.activity.id !== activity.id)
  if (wanted !== undefined) {
    await choose(wanted.id)
  } else if (fastest !== undefined) {
    await choose(fastest.activity.id)
  }
})
</script>

<template>
  <div class="flex flex-col lg:h-full">
    <div class="mb-3 shrink-0">
      <UButton
        :to="`/activities/${route.params.id}`"
        size="sm"
        color="neutral"
        variant="link"
        icon="i-lucide-arrow-left"
        class="px-0"
      >
        Back to the activity
      </UButton>
    </div>

    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="soft"
      class="mb-3 shrink-0"
    />
    <div
      v-if="found !== undefined && found.rivals.length === 0"
      class="m-auto max-w-md space-y-4 text-center"
    >
      <SportFigure
        :sport="found.activity.sport"
        class="mx-auto size-20 text-run"
      />
      <h1>Nobody to race yet</h1>
      <p class="text-pretty text-muted">
        A race needs another activity on the same route, and both need their map. Splits can get the maps by itself.
      </p>
      <UButton to="/settings">
        Open Settings
      </UButton>
    </div>
    <LoadingLane
      v-else-if="problem === '' && race === undefined"
      text="Calling my past self to the start"
      class="m-auto"
    />

    <!-- On a phone the race comes before the list, on a wide screen it is beside it. -->
    <div
      v-else-if="found !== undefined && race !== undefined && moment !== undefined && past !== undefined"
      class="grid flex-1 content-start gap-x-10 gap-y-6 lg:min-h-0 lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-normal"
    >
      <RaceBoard
        :race="race"
        :moment="moment"
        :mine="found.activity"
        :past="past"
        :is-over="pointed === undefined"
      />
      <div class="flex min-h-0 flex-col gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <LazyRaceMap
          :key="found.activity.id"
          :race="race"
          :moment="moment"
          :sport="found.activity.sport"
          :mine-name="shortDay(found.activity)"
          :past-name="shortDay(past)"
          :playing="playing"
          class="h-80 lg:h-auto lg:min-h-0 lg:flex-1"
        />
        <RaceGap
          :race="race"
          :past-name="shortDay(past)"
          :place="place"
          :playing="playing"
          class="h-44 shrink-0"
          @point="pointAt"
          @play="toggleReplay"
        />
      </div>
      <PhotoFinish
        :model-value="past.id"
        :mine="found.activity"
        :rivals="found.rivals"
        class="lg:col-start-1 lg:row-start-2"
        @update:model-value="choose"
      />
    </div>
  </div>
</template>
