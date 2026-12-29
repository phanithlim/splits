import type { StyleSpecification } from 'maplibre-gl'

export type MapLook = 'light' | 'dark'

export const MAP_STYLES: Record<MapLook, string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark'
}

// Pixels between the route and the edges, for the tools that lie on the map.
export const MAP_ROOM = { top: 64, right: 56, bottom: 40, left: 56 }

// One hue from calm to strong. On the dark map the strong end is the light one.
export const ROUTE_COLOURS: Record<MapLook, { steps: string[], rest: string, edge: string }> = {
  light: { steps: ['#f3b09c', '#ea7d58', '#d2451e', '#97300f', '#4f1808'], rest: '#a9afb3', edge: '#ffffff' },
  dark: { steps: ['#7d3019', '#b9441f', '#ea6a3c', '#f7a172', '#ffd8a6'], rest: '#5b6669', edge: '#101415' }
}

const LAND = '#1b2224'
const WATER = '#16323d'
const ROAD = '#343f43'
const WORDS = '#94a3a8'

// The dark map in the colours of Splits, so it is one surface with the page. The first match counts.
const DARK_COLOURS: { layer: RegExp, colour: string }[] = [
  { layer: /^(background|road_area_pier|road_pier|landcover_ice_shelf|landcover_glacier)$/, colour: LAND },
  { layer: /^water/, colour: WATER },
  { layer: /wood|park/, colour: '#1c2b27' },
  { layer: /residential|building|aeroway/, colour: '#20292b' },
  { layer: /motorway_inner|major_inner/, colour: '#465257' },
  { layer: /casing/, colour: LAND },
  { layer: /motorway|major/, colour: '#465257' },
  { layer: /highway_minor/, colour: ROAD },
  { layer: /highway_path/, colour: '#2b3538' },
  { layer: /railway/, colour: '#2b3538' },
  { layer: /boundary/, colour: '#4a575b' }
]

export function toDarkMap(style: StyleSpecification): StyleSpecification {
  for (const layer of style.layers) {
    const found = DARK_COLOURS.find(entry => entry.layer.test(layer.id))
    if (layer.type === 'symbol') {
      layer.paint = { ...layer.paint, 'text-color': WORDS, 'text-halo-color': LAND, 'text-halo-width': 1.2 }
    } else if (found !== undefined && layer.type === 'background') {
      layer.paint = { 'background-color': found.colour }
    } else if (found !== undefined && layer.type === 'fill') {
      layer.paint = { ...layer.paint, 'fill-color': found.colour, 'fill-outline-color': found.colour }
      // The woods ask for a picture that the map maker does not have.
      delete layer.paint['fill-pattern']
    } else if (found !== undefined && layer.type === 'line') {
      layer.paint = { ...layer.paint, 'line-color': found.colour }
    }
  }
  return style
}

// Only streets and water in grey, without names. The studio gives them a colour.
const STREET_GREYS: { layer: RegExp, colour: string }[] = [
  { layer: /^water/, colour: '#141414' },
  { layer: /casing|subtle/, colour: '#000000' },
  { layer: /motorway/, colour: '#8c8c8c' },
  { layer: /major/, colour: '#6e6e6e' },
  { layer: /highway_minor/, colour: '#383838' },
  { layer: /highway_path|railway/, colour: '#202020' }
]

export function toStreets(style: StyleSpecification): StyleSpecification {
  style.layers = style.layers.filter(layer => layer.type !== 'symbol')
  for (const layer of style.layers) {
    const found = STREET_GREYS.find(entry => entry.layer.test(layer.id))
    const colour = found === undefined ? '#000000' : found.colour
    if (layer.type === 'background') {
      layer.paint = { 'background-color': colour }
    } else if (layer.type === 'fill') {
      layer.paint = { 'fill-color': colour }
    } else if (layer.type === 'line') {
      layer.paint = { ...layer.paint, 'line-color': colour, 'line-opacity': 1 }
    }
  }
  return style
}

// Used when the map maker cannot be reached.
export function blankMap(look: MapLook): StyleSpecification {
  const colour = look === 'dark' ? LAND : '#eef0f1'
  return { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': colour } }] }
}
