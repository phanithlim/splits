<script setup lang="ts">
// The race on the map. My past self is a ghost, like in a racing game.
import { LngLatBounds } from 'maplibre-gl'
import type { GeoJSONSource, Map as MapView } from 'maplibre-gl'

const props = defineProps<{
  race: Race
  moment: RaceMoment
  sport: string
  mineName: string
  pastName: string
  playing: boolean
}>()

const LINE_LOOK = { 'line-cap': 'round', 'line-join': 'round' } as const
// A tail is this part of the whole race.
const TAIL = 0.05
// Two lanes beside each other, so both tails can be seen.
const LANE = 3
// A name changes its side only when the runners are this many pixels apart, or it would jump.
const CLEAR = 10

const colorMode = useColorMode()
// Not in a ref: Vue must not watch the inside of a map.
let map: MapView | undefined
// Goes up when the map moves, because then the runners must move with it.
const moves = ref(0)

const isDark = computed(() => colorMode.value === 'dark')
const colours = computed(() => ROUTE_COLOURS[isDark.value ? 'dark' : 'light'])
const signs = computed(() => ({ mine: isDark.value ? '#e5633a' : '#d2451e', past: isDark.value ? '#e9edee' : '#2f3a3d' }))

const bounds = computed(() => {
  const box = new LngLatBounds()
  for (const spot of [...props.race.mine, ...props.race.past]) {
    box.extend(spot.lngLat)
  }
  return box
})

const runners = computed(() => [
  { key: 'past', name: props.pastName, ...onScreen(props.race.past, props.moment.past) },
  { key: 'mine', name: props.mineName, ...onScreen(props.race.mine, props.moment.mine) }
])

// Each name stands on the side away from the other runner.
const mineIsLeft = ref(true)
watch(runners, ([past, mine]) => {
  if (past !== undefined && mine !== undefined && Math.abs(past.left - mine.left) > CLEAR) {
    mineIsLeft.value = mine.left < past.left
  }
})

function onScreen(spots: RaceSpot[], spot: RaceSpot): { left: number, top: number, isFacingLeft: boolean } {
  // Read first, so Vue asks again when the map is there and after each move.
  if (moves.value === 0 || map === undefined) {
    return { left: 0, top: 0, isFacingLeft: false }
  }
  const place = map.project(spot.lngLat)
  const soon = raceSpot(spots, 'metres', spot.metres + props.race.length / 200)
  return { left: place.x, top: place.y, isFacingLeft: map.project(soon.lngLat).x < place.x - 1 }
}

function toLine(places: [number, number][]) {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: places } } as const
}

function tailOf(key: 'mine' | 'past') {
  return toLine(raceTail(props.race[key], props.moment[key], props.race.length * TAIL))
}

function drawRace(view: MapView) {
  view.addSource('way', { type: 'geojson', tolerance: 0, data: toLine(props.race.mine.map(spot => spot.lngLat)) })
  view.addLayer({ id: 'way-edge', type: 'line', source: 'way', layout: LINE_LOOK, paint: { 'line-color': colours.value.edge, 'line-width': 12 } })
  view.addLayer({ id: 'way', type: 'line', source: 'way', layout: LINE_LOOK, paint: { 'line-color': signs.value.past, 'line-width': 8, 'line-opacity': 0.3 } })
  view.addSource('tail-past', { type: 'geojson', tolerance: 0, data: tailOf('past') })
  view.addSource('tail-mine', { type: 'geojson', tolerance: 0, data: tailOf('mine') })
  view.addLayer({ id: 'tail-past', type: 'line', source: 'tail-past', layout: LINE_LOOK, paint: { 'line-color': signs.value.past, 'line-width': 4, 'line-offset': LANE } })
  view.addLayer({ id: 'tail-mine', type: 'line', source: 'tail-mine', layout: LINE_LOOK, paint: { 'line-color': signs.value.mine, 'line-width': 4, 'line-offset': -LANE } })
  moves.value++
}

function start(view: MapView) {
  map = view
  view.on('move', () => moves.value++)
  view.on('resize', () => moves.value++)
}

watch(() => props.moment, () => {
  if (map === undefined) {
    return
  }
  for (const key of ['mine', 'past'] as const) {
    const source = map.getSource<GeoJSONSource>(`tail-${key}`)
    if (source !== undefined) {
      source.setData(tailOf(key))
    }
  }
})
</script>

<template>
  <MapFrame
    :bounds="bounds"
    @start="start"
    @draw="drawRace"
  >
    <div
      v-for="runner in runners"
      :key="runner.key"
      class="pointer-events-none absolute top-0 left-0"
      :style="{ transform: `translate(${runner.left}px, ${runner.top}px)` }"
    >
      <span
        class="absolute top-0 -translate-y-1/2 rounded-sm px-1.5 text-xs/5 font-semibold whitespace-nowrap text-inverted"
        :class="[runner.key === 'mine' ? 'bg-run' : 'bg-inverted', (runner.key === 'mine') === mineIsLeft ? 'right-5.5' : 'left-5.5']"
      >{{ runner.name }}</span>
      <span
        class="absolute grid size-9 -translate-1/2 place-items-center rounded-full border-2"
        :class="runner.key === 'mine' ? 'border-default bg-run text-inverted' : 'border-dashed border-inverted bg-default/80 text-highlighted'"
      >
        <SportFigure
          :sport="sport"
          :moving="playing"
          endless
          class="size-6"
          :class="{ '-scale-x-100': runner.isFacingLeft }"
        />
      </span>
    </div>
  </MapFrame>
</template>
