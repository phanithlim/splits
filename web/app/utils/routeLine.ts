// A place of the route, with how far along the line it is, from 0 to 1.
export interface RoutePlace {
  index: number
  lngLat: [number, number]
  progress: number
}

export interface Spot {
  x: number
  y: number
}

const MOST_MARKS = 9
const MARK_STEPS = [1, 2, 5, 10, 20, 50, 100]

// The map measures a line on its flat picture of the world, so this does the same.
export function onFlatMap(lng: number, lat: number): Spot {
  return { x: lng / 360, y: -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI) }
}

export function fromFlatMap(spot: Spot): [lng: number, lat: number] {
  return [spot.x * 360, Math.atan(Math.exp(-2 * Math.PI * spot.y)) * 360 / Math.PI - 90]
}

export function routePlaces(points: TrackPoint[]): RoutePlace[] {
  const list: RoutePlace[] = []
  let length = 0
  let before: { x: number, y: number } | undefined
  points.forEach((point, index) => {
    if (point.lat === null || point.lng === null) {
      return
    }
    const here = onFlatMap(point.lng, point.lat)
    if (before !== undefined) {
      length += Math.hypot(here.x - before.x, here.y - before.y)
    }
    before = here
    list.push({ index, lngLat: [point.lng, point.lat], progress: length })
  })
  for (const place of list) {
    place.progress = length === 0 ? 0 : place.progress / length
  }
  return list
}

// The colour of a line that changes along the way: a colour, a progress, the next colour, and so on.
export function routeColours(places: RoutePlace[], colourOf: (index: number) => string): (string | number)[] {
  const list: (string | number)[] = []
  let colour = ''
  let last = 0
  for (const place of places) {
    const next = colourOf(place.index)
    if (list.length === 0) {
      list.push(next)
      colour = next
    } else if (next !== colour && place.progress > last) {
      list.push(place.progress, next)
      colour = next
      last = place.progress
    }
  }
  return list
}

export function nearestRoutePlace(places: RoutePlace[], lng: number, lat: number): RoutePlace | undefined {
  const target = onFlatMap(lng, lat)
  let nearest: RoutePlace | undefined
  let smallest = Infinity
  for (const place of places) {
    const here = onFlatMap(place.lngLat[0], place.lngLat[1])
    const difference = Math.hypot(here.x - target.x, here.y - target.y)
    if (difference < smallest) {
      smallest = difference
      nearest = place
    }
  }
  return nearest
}

// Where to write 1, 2, 3 km, or 5, 10, 15 km on a long route.
export function kmMarks(points: TrackPoint[], places: RoutePlace[]): { km: number, lngLat: [number, number] }[] {
  const metres = trackPlaces(points)
  const total = Number(metres[metres.length - 1]) / 1000
  const step = MARK_STEPS.find(candidate => total / candidate <= MOST_MARKS)
  const marks: { km: number, lngLat: [number, number] }[] = []
  if (step === undefined || !points.some(point => point.distance_m !== null && point.distance_m > 0)) {
    return marks
  }
  for (let km = step; km < total; km += step) {
    const place = places.find(candidate => Number(metres[candidate.index]) >= km * 1000)
    if (place !== undefined) {
      marks.push({ km, lngLat: place.lngLat })
    }
  }
  return marks
}

// Only the shape of the route, for a picture without a map.
export function routeSpots(points: TrackPoint[]): Spot[] {
  const spots: Spot[] = []
  for (const point of points) {
    if (point.lat !== null && point.lng !== null) {
      spots.push(onFlatMap(point.lng, point.lat))
    }
  }
  return spots
}
