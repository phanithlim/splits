<script setup lang="ts">
// The map behind a route: its light and dark look, its problems and its makers. The route itself comes from outside.
import { Map as MapView, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import type { LngLatBounds } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

const props = defineProps<{ bounds: LngLatBounds }>()
const emit = defineEmits<{
  // Once, before anything is seen.
  start: [view: MapView]
  // Each time a look is loaded, because that removes all lines.
  draw: [view: MapView]
}>()

const colorMode = useColorMode()
const holder = useTemplateRef<HTMLElement>('holder')
const problem = ref('')
const canDraw = ref(true)
const isReady = ref(false)
const look = computed<MapLook>(() => colorMode.value === 'dark' ? 'dark' : 'light')

setWorkerUrl(workerUrl)
// Not in a ref: Vue must not watch the inside of a map.
let map: MapView | undefined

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
      bounds: props.bounds,
      fitBoundsOptions: { padding: MAP_ROOM },
      // One finger scrolls the page, two move the map.
      cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
      dragRotate: false,
      // The makers of the map are named under it.
      attributionControl: false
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
    emit('draw', view)
  })
  view.on('error', () => {
    // Without the background the route can still be drawn.
    if (!isReady.value) {
      isReady.value = true
      problem.value = 'The map background cannot be reached, so only the route is shown.'
      view.setStyle(blankMap(look.value), { diff: false })
    }
  })
  emit('start', view)
  showStyle(view)
})

onBeforeUnmount(() => {
  if (map !== undefined) {
    map.remove()
  }
})

watch(look, () => {
  if (map !== undefined) {
    showStyle(map)
  }
})
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-elevated">
      <HeightLines />
      <div
        ref="holder"
        class="size-full transition-opacity duration-500"
        :class="{ 'opacity-0': !isReady && canDraw }"
        role="region"
        aria-label="Map of the route"
      />
      <div class="pointer-events-none absolute top-2.5 left-2.5 flex flex-col items-start gap-2">
        <slot
          v-if="canDraw"
          name="legend"
        />
        <p
          v-if="problem !== ''"
          class="max-w-64 rounded-md bg-default px-3 py-2 text-sm"
        >
          {{ problem }}
        </p>
      </div>
      <slot v-if="canDraw && isReady" />
    </div>
    <!-- Their licence asks for the names beside the map. -->
    <p class="shrink-0 text-right text-[0.625rem] leading-none text-dimmed">
      Map <a
        href="https://openfreemap.org"
        class="hover:underline"
      >OpenFreeMap</a> © <a
        href="https://www.openmaptiles.org"
        class="hover:underline"
      >OpenMapTiles</a> © <a
        href="https://www.openstreetmap.org/copyright"
        class="hover:underline"
      >OpenStreetMap</a>
    </p>
  </div>
</template>

<style>
/* The map makes these elements itself, so they cannot be scoped. */
.maplibregl-map {
  font-family: inherit;
}

.maplibregl-map .maplibregl-ctrl-group {
  background: var(--ui-bg);
  box-shadow: none;
}

.maplibregl-map .maplibregl-ctrl-group button + button {
  border-color: var(--ui-border);
}

/* The signs on the buttons are black pictures. */
.dark .maplibregl-map .maplibregl-ctrl-icon {
  filter: invert(1);
}
</style>
