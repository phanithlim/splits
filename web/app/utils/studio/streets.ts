import type { Map as MapView } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

// Two for each pixel on the page, as on a phone, so the streets are not too thin.
const DENSITY = 2
const TILE = 512
const LONGEST_WAIT_MS = 20_000

// Draws the streets once, on a map that nobody sees.
export async function readStreets({ fit, width, height }: StreetsPlace): Promise<ImageBitmap> {
  const maps = await import('maplibre-gl')
  maps.setWorkerUrl(workerUrl)
  const holder = document.createElement('div')
  holder.style.cssText = `position:fixed;top:0;left:-9999px;width:${width / DENSITY}px;height:${height / DENSITY}px`
  document.body.append(holder)
  let view: MapView | undefined
  try {
    // The routes are drawn by the picture itself, so the map must have exactly the same place and scale.
    view = new maps.Map({
      container: holder,
      center: fromFlatMap({ x: (width / 2 - fit.x) / fit.scale, y: (height / 2 - fit.y) / fit.scale }),
      zoom: Math.log2(fit.scale / DENSITY / TILE),
      pixelRatio: DENSITY,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      canvasContextAttributes: { preserveDrawingBuffer: true }
    })
    view.setStyle(MAP_STYLES.dark, { diff: false, transformStyle: (_, next) => toStreets(next) })
    await waitForMap(view)
    return await createImageBitmap(view.getCanvas())
  } finally {
    if (view !== undefined) {
      view.remove()
    }
    holder.remove()
  }
}

function waitForMap(view: MapView): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The map takes too long.')), LONGEST_WAIT_MS)
    view.once('idle', () => {
      clearTimeout(timer)
      resolve()
    })
    view.on('error', () => {
      // One missing tile is no problem, a missing map is.
      if (!view.isStyleLoaded()) {
        clearTimeout(timer)
        reject(new Error('The map cannot be reached.'))
      }
    })
  })
}
