<script setup lang="ts">
import { LngLatBounds, Map as MapView, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import type { ExpressionSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

const props = defineProps<{
  points: TrackPoint[]
  // The figure that colours the route.
  line: TrackLine
  // Only this part is coloured, for a lap or while the run is played.
  range?: TrackRange
  // The camera goes to this part.
  focus?: TrackRange
  pointed?: number
}>()

const emit = defineEmits<{ point: [index: number | undefined] }>()

// More room at the bottom, for the name of the map maker.
const ROOM = { top: 64, right: 56, bottom: 56, left: 56 }
const LINE_LOOK = { 'line-cap': 'round', 'line-join': 'round' } as const
const UNSEEN = 'rgba(0, 0, 0, 0)'

const colorMode = useColorMode()
const holder = useTemplateRef<HTMLElement>('holder')
const problem = ref('')
const canDraw = ref(true)
const isReady = ref(false)

setWorkerUrl(workerUrl)
// Not in a ref: Vue must not watch the inside of a map.
let map: MapView | undefined
let runner: Marker | undefined

const look = computed<MapLook>(() => colorMode.value === 'dark' ? 'dark' : 'light')
const colours = computed(() => ROUTE_COLOURS[look.value])
const places = computed(() => routePlaces(props.points))
const limits = computed(() => colourLimits(props.line))

function limitText(limit: number): string {
  return String(formatTrackValue(props.line.figure, limit).split('\u00A0')[0])
}

// The route is one line that changes its colour, so its colours follow the runner at once.
function routePaint(): ExpressionSpecification {
  const list = routeColours(places.value, (index) => {
    if (props.range !== undefined && (index < props.range.from || index >= props.range.to)) {
      return UNSEEN
    }
    const step = colourStep(props.line, limits.value, index)
    return step === null ? colours.value.rest : String(colours.value.steps[step])
  })
  // A step needs at least two colours.
  if (list.length === 1) {
    list.push(1, String(list[0]))
  }
  return ['step', ['line-progress'], ...list] as unknown as ExpressionSpecification
}

function paintRoute() {
  if (map !== undefined && map.getLayer('route') !== undefined) {
    map.setPaintProperty('route', 'line-gradient', routePaint(), { validate: false })
  }
}

function bounds(range?: TrackRange): LngLatBounds {
  const box = new LngLatBounds()
  for (const place of places.value) {
    if (range === undefined || (place.index >= range.from && place.index <= range.to)) {
      box.extend(place.lngLat)
    }
  }
  return box
}

// Runs again when the light or dark map is loaded, because that removes our lines.
function drawRoute() {
  if (map === undefined || map.getSource('route') !== undefined) {
    return
  }
  // Without a tolerance of 0 the map leaves out corners when it is zoomed out.
  map.addSource('route', {
    type: 'geojson',
    tolerance: 0,
    lineMetrics: true,
    data: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: places.value.map(place => place.lngLat) }
    }
  })
  map.addLayer({
    id: 'route-edge',
    type: 'line',
    source: 'route',
    layout: LINE_LOOK,
    paint: { 'line-color': colours.value.edge, 'line-width': 9 }
  })
  map.addLayer({
    id: 'route-rest',
    type: 'line',
    source: 'route',
    layout: LINE_LOOK,
    paint: { 'line-color': colours.value.rest, 'line-width': 3 }
  })
  map.addLayer({
    id: 'route',
    type: 'line',
    source: 'route',
    layout: LINE_LOOK,
    paint: { 'line-gradient': routePaint(), 'line-width': 5 }
  })
  // Wide and invisible, so the route is easy to touch.
  map.addLayer({
    id: 'route-touch',
    type: 'line',
    source: 'route',
    paint: { 'line-color': '#000000', 'line-opacity': 0, 'line-width': 28 }
  })
}

function makeSign(className: string, text = ''): HTMLElement {
  const sign = document.createElement('div')
  sign.className = className
  sign.textContent = text
  return sign
}

function addSigns(target: MapView) {
  for (const mark of kmMarks(props.points, places.value)) {
    new Marker({ element: makeSign('route-km', String(mark.km)) }).setLngLat(mark.lngLat).addTo(target)
  }
  const first = places.value[0]
  const last = places.value[places.value.length - 1]
  if (first === undefined || last === undefined) {
    return
  }
  // On two sides, so both can be read when a run ends where it began.
  new Marker({ element: makeSign('route-end', 'Finish'), anchor: 'left', offset: [8, 0] }).setLngLat(last.lngLat).addTo(target)
  new Marker({ element: makeSign('route-end', 'Start'), anchor: 'right', offset: [-8, 0] }).setLngLat(first.lngLat).addTo(target)
}

function moveRunner() {
  if (map === undefined) {
    return
  }
  const place = places.value.find(candidate => candidate.index === props.pointed)
  if (place === undefined) {
    if (runner !== undefined) {
      runner.remove()
      runner = undefined
    }
    return
  }
  if (runner === undefined) {
    runner = new Marker({ element: makeSign('route-runner') }).setLngLat(place.lngLat).addTo(map)
  }
  runner.setLngLat(place.lngLat)
}

function showStyle(view: MapView) {
  view.setStyle(MAP_STYLES[look.value], {
    diff: false,
    transformStyle: (_, next) => look.value === 'dark' ? toDarkMap(next) : next
  })
}

onMounted(() => {
  if (holder.value === null) {
    return
  }
  try {
    map = new MapView({
      container: holder.value,
      bounds: bounds(),
      fitBoundsOptions: { padding: ROOM },
      // One finger scrolls the page, two move the map.
      cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
      dragRotate: false,
      attributionControl: { compact: true }
    })
  } catch {
    canDraw.value = false
    problem.value = 'This browser cannot draw the map, because WebGL is off.'
    return
  }
  const view = map
  view.addControl(new NavigationControl({ showCompass: false }), 'top-right')
  view.on('style.load', () => {
    isReady.value = true
    drawRoute()
  })
  view.on('error', () => {
    // Without the background the route can still be drawn.
    if (!isReady.value) {
      isReady.value = true
      problem.value = 'The map background cannot be reached, so only the route is shown.'
      view.setStyle(blankMap(look.value), { diff: false })
    }
  })
  view.on('mousemove', 'route-touch', (event) => {
    const place = nearestRoutePlace(places.value, event.lngLat.lng, event.lngLat.lat)
    emit('point', place === undefined ? undefined : place.index)
  })
  view.on('mouseleave', 'route-touch', () => emit('point', undefined))
  showStyle(view)
  addSigns(view)
  moveRunner()
})

onBeforeUnmount(() => {
  if (map !== undefined) {
    map.remove()
  }
})

watch(() => props.pointed, moveRunner)
watch([() => props.range, () => props.line], paintRoute)
watch(() => props.focus, () => {
  if (map !== undefined) {
    map.fitBounds(bounds(props.focus), { padding: ROOM, maxZoom: 16 })
  }
})
watch(look, () => {
  if (map !== undefined) {
    showStyle(map)
  }
})
</script>

<template>
  <div class="relative overflow-hidden rounded-lg bg-elevated">
    <HeightLines />
    <div
      ref="holder"
      class="size-full transition-opacity duration-500"
      :class="{ 'opacity-0': !isReady && canDraw }"
      role="region"
      aria-label="Map of the route"
    />
    <div class="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-2">
      <!-- Each colour is a fifth of the route, and the numbers are where one colour ends. -->
      <div
        v-if="canDraw"
        class="rounded-md bg-default px-3 pt-2 pb-1.5 text-xs text-muted"
      >
        <span class="flex">
          <span
            v-for="colour in colours.steps"
            :key="colour"
            class="h-2 w-10 first:rounded-l-full last:rounded-r-full"
            :style="{ background: colour }"
          />
        </span>
        <span class="relative mt-1 block h-4 tabular-nums">
          <span
            v-for="(limit, index) in limits"
            :key="index"
            class="absolute -translate-x-1/2"
            :style="{ left: `${(index + 1) / ROUTE_STEPS * 100}%` }"
          >{{ limitText(limit) }}</span>
        </span>
        <span class="flex justify-between">
          <span>{{ line.figure === 'pace' ? 'slower' : 'lower' }}</span>
          <span>{{ line.unit }}</span>
          <span>{{ line.figure === 'pace' ? 'faster' : 'higher' }}</span>
        </span>
      </div>
      <p
        v-if="problem !== ''"
        class="max-w-64 rounded-md bg-default px-3 py-2 text-sm"
      >
        {{ problem }}
      </p>
    </div>
  </div>
</template>

<style>
/* The map makes these elements itself, so they cannot be scoped. */
.maplibregl-map {
  font-family: inherit;
}

.maplibregl-map .maplibregl-ctrl-group,
.maplibregl-map .maplibregl-ctrl-attrib.maplibregl-compact {
  background: var(--ui-bg);
}

.maplibregl-map .maplibregl-ctrl-group button + button {
  border-color: var(--ui-border);
}

.maplibregl-map .maplibregl-ctrl-attrib,
.maplibregl-map .maplibregl-ctrl-attrib a {
  color: var(--ui-text-muted);
  font-size: 12px;
}

/* The signs on the buttons are black pictures. */
.dark .maplibregl-map .maplibregl-ctrl-icon,
.dark .maplibregl-map .maplibregl-ctrl-attrib-button {
  filter: invert(1);
}

.route-end {
  z-index: 1;
  border-radius: 4px;
  background: var(--ui-bg-inverted);
  color: var(--ui-bg);
  padding: 0 6px;
  font-size: 12px;
  line-height: 20px;
  font-weight: 600;
  pointer-events: none;
}

.route-km {
  min-width: 18px;
  border-radius: 9px;
  background: var(--ui-bg);
  color: var(--ui-text-highlighted);
  box-shadow: 0 0 0 1px var(--ui-border-accented);
  padding: 0 4px;
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
  text-align: center;
  pointer-events: none;
}

.route-runner {
  z-index: 2;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 3px solid #ffffff;
  background: var(--run);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4), 0 2px 6px rgb(0 0 0 / 0.35);
  pointer-events: none;
}
</style>
