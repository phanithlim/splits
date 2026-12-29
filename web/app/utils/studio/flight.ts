// The ground is a square around the route, large enough to look far away.
export const GROUND = 3000
const ROUTE_ROOM = 1200
export const GROUND_SIZE = { width: GROUND, height: GROUND }

// A stop after each few steps on the ground.
const STOP = 16
const LEAST_STOPS = 120
const MOST_STOPS = 1400
const LOOK = 3
// So many seconds it takes the camera, and me, to turn to a new direction.
const CAMERA_TURNS = 1.2
const I_TURN = 0.15
const CAMERA_FOLLOWS = 0.35
const LARGEST_CALM = 24
// The camera turns only half as much as I do, so it sees me from the back, the side and the front.
const TURN_SHARE = 0.5
// On many laps it would turn all the time, and that makes one dizzy.
const MOST_TURN = 1.4 * Math.PI
// It also goes slowly from one side of me to the other, and back after so many seconds.
const ASIDE = 0.62
const SWING_SECONDS = 21

// As old games look at their world. 0 is straight from above.
const TILT = 0.92
// In so many seconds it rises to see the whole way.
const RISE_SECONDS = 3.6

// Looks at one place of the ground from far away, so near and far are equally large.
export interface Camera {
  target: Spot
  // 0 looks to the north.
  heading: number
  // Pixels for each step on the ground.
  scale: number
  // Where the target is on the picture.
  middle: Spot
}

export interface SeenSpot extends Spot {
  // More is farther away.
  depth: number
}

export function groundFit(route: Spot[]): RouteFit {
  const edge = (GROUND - ROUTE_ROOM) / 2
  return fitRoute(route, { x: edge, y: edge, width: ROUTE_ROOM, height: ROUTE_ROOM })
}

// A place on the ground, or above it.
export function seenFrom({ target, heading, scale, middle }: Camera, spot: Spot, up = 0): SeenSpot {
  const right = (spot.x - target.x) * Math.cos(heading) + (spot.y - target.y) * Math.sin(heading)
  const ahead = (spot.x - target.x) * Math.sin(heading) - (spot.y - target.y) * Math.cos(heading)
  return {
    x: middle.x + scale * right,
    y: middle.y - scale * (ahead * Math.cos(TILT) + up * Math.sin(TILT)),
    depth: ahead * Math.sin(TILT) - up * Math.cos(TILT)
  }
}

// The pen draws flat on the ground after this, or on a floor above it.
export function lieDown(pen: CanvasRenderingContext2D, { target, heading, scale, middle }: Camera, up = 0) {
  const right = scale * Math.cos(heading)
  const down = scale * Math.sin(heading)
  pen.translate(middle.x, middle.y - scale * up * Math.sin(TILT))
  pen.transform(right, -down * Math.cos(TILT), down, right * Math.cos(TILT), 0, 0)
  pen.translate(-target.x, -target.y)
}

interface Flight {
  xs: number[]
  ys: number[]
  // Where I look, and where the camera looks.
  mine: number[]
  headings: number[]
  // The camera of the whole route.
  centre: Spot
  heading: number
  wide: number
  deep: number
}

// Each value goes to the mean of its neighbours, so the camera never jumps.
function calm(values: number[], reach: number): number[] {
  return values.map((_, index) => {
    let sum = 0
    for (let step = -reach; step <= reach; step++) {
      sum += Number(values[Math.min(values.length - 1, Math.max(0, index + step))])
    }
    return sum / (2 * reach + 1)
  })
}

// A soft curve through the values, because straight parts between them can be seen as small kicks.
function softAt(values: number[], at: number): number {
  const place = Math.min(1, Math.max(0, at)) * (values.length - 1)
  const index = Math.min(values.length - 2, Math.floor(place))
  const share = place - index
  const pick = (step: number) => Number(values[Math.min(values.length - 1, Math.max(0, index + step))])
  const [before, from, to, after] = [pick(-1), pick(0), pick(1), pick(2)]
  return from + share * ((to - before) / 2 + share * (before - 2.5 * from + 2 * to - after / 2 + share * (1.5 * (from - to) + (after - before) / 2)))
}

// The same direction, but without a full turn between the two.
export function nearTurn(angle: number, other: number): number {
  return angle - Math.round((angle - other) / (2 * Math.PI)) * 2 * Math.PI
}

// A video asks for the same flight in every frame.
const known = new WeakMap<Spot[], { seconds: number, flight: Flight }>()

function flightOf(line: Spot[], seconds: number): Flight {
  const saved = known.get(line)
  if (saved !== undefined && saved.seconds === seconds) {
    return saved.flight
  }
  const stops = Math.round(Math.min(MOST_STOPS, Math.max(LEAST_STOPS, lengthOf(line) / STOP)))
  const way = spotsAlong(line, stops)
  const reachOf = (time: number) => Math.round(Math.min(stops / LARGEST_CALM, Math.max(1, stops * time / seconds)))
  const headings: number[] = []
  let turned = 0
  way.forEach((_, index) => {
    const from = way[Math.max(0, index - LOOK)]
    const to = way[Math.min(way.length - 1, index + LOOK)]
    const before = headings[index - 1]
    if (from !== undefined && to !== undefined) {
      const heading = Math.atan2(to.x - from.x, from.y - to.y)
      headings.push(before === undefined ? heading : nearTurn(heading, before))
      turned += before === undefined ? 0 : Math.abs(nearTurn(heading, before) - before)
    }
  })
  const first = Number(headings[0])
  const follow = Math.min(TURN_SHARE, MOST_TURN / Math.max(1, turned))
  const camera = headings.map(heading => first + (heading - first) * follow)
  const turns = calm(calm(camera, reachOf(CAMERA_TURNS)), reachOf(CAMERA_TURNS)).map((heading, index) => {
    return heading + Math.cos(index / stops * seconds / SWING_SECONDS * Math.PI * 2) * ASIDE
  })
  const place = reachOf(CAMERA_FOLLOWS)
  const flight = {
    xs: calm(calm(way.map(spot => spot.x), place), place),
    ys: calm(calm(way.map(spot => spot.y), place), place),
    mine: calm(headings, reachOf(I_TURN)),
    headings: turns,
    // Not from the calm turns, so the end is the same for each length of the video.
    ...overviewOf(way, Number(camera[camera.length - 1]))
  }
  known.set(line, { seconds, flight })
  return flight
}

// The wide side of the route lies across the picture.
function overviewOf(way: Spot[], last: number): Pick<Flight, 'centre' | 'heading' | 'wide' | 'deep'> {
  const middle = { x: way.reduce((sum, spot) => sum + spot.x, 0) / way.length, y: way.reduce((sum, spot) => sum + spot.y, 0) / way.length }
  let wide = 0
  let high = 0
  let both = 0
  for (const { x, y } of way) {
    wide += (x - middle.x) ** 2
    high += (y - middle.y) ** 2
    both += (x - middle.x) * (y - middle.y)
  }
  // A little more, because a corner looks better than a side.
  const across = 0.5 * Math.atan2(2 * both, wide - high) + 0.3
  const heading = nearTurn(across, last)
  const turned = Math.abs(heading - last) > Math.PI / 2 ? heading + Math.PI * Math.sign(last - heading) : heading
  const rights = way.map(({ x, y }) => x * Math.cos(turned) + y * Math.sin(turned))
  const aheads = way.map(({ x, y }) => x * Math.sin(turned) - y * Math.cos(turned))
  const right = (Math.min(...rights) + Math.max(...rights)) / 2
  const ahead = (Math.min(...aheads) + Math.max(...aheads)) / 2
  return {
    centre: { x: right * Math.cos(turned) + ahead * Math.sin(turned), y: right * Math.sin(turned) - ahead * Math.cos(turned) },
    heading: turned,
    wide: Math.max(...rights) - Math.min(...rights),
    deep: Math.max(...aheads) - Math.min(...aheads)
  }
}

function between(from: number, to: number, share: number): number {
  return from + (to - from) * share
}

// Soft at its start and its end.
function easeOver(share: number): number {
  const inside = Math.min(1, Math.max(0, share))
  return inside ** 3 * (inside * (inside * 6 - 15) + 10)
}

// How close the camera is to me: far at the start and the finish, close on the way.
export function closenessOf({ start, share, waySeconds }: StudioMoment): number {
  const rise = Math.min(0.3, RISE_SECONDS / waySeconds)
  return easeOver(start) * (1 - easeOver((share - 1 + rise) / rise))
}

// In which direction I go. With joy I look at the camera, a little from the side.
export function myHeading(line: Spot[], { share, waySeconds }: StudioMoment, camera: Camera, joy: number): number {
  const heading = softAt(flightOf(line, waySeconds).mine, share)
  return between(heading, nearTurn(camera.heading + Math.PI - 0.5, heading), joy)
}

// The room above the route is for me, when I stand at its far end. Near is its scale on the way.
export function cameraAt({ moment }: Drawing, line: Spot[], box: Box, me: number, near: number): Camera {
  const flight = flightOf(line, moment.waySeconds)
  const close = closenessOf(moment)
  const { share } = moment
  const heading = softAt(flight.headings, share)
  const middle = middleOf(box)
  const whole = Math.min(box.width / Math.max(1, flight.wide), (box.height - me) / Math.max(1, flight.deep * Math.cos(TILT))) * 0.92
  // It breathes a little on the way.
  const breath = 1 + 0.08 * Math.sin(share * moment.waySeconds / SWING_SECONDS * Math.PI * 4)
  return {
    target: { x: between(flight.centre.x, softAt(flight.xs, share), close), y: between(flight.centre.y, softAt(flight.ys, share), close) },
    heading: between(nearTurn(flight.heading, heading), heading, close) + sway(moment, 0.05) * 0.12 * (1 - close),
    scale: Math.exp(between(Math.log(whole), Math.log(near * breath), close)),
    middle: { x: middle.x, y: middle.y + me * between(0.5, 0.35, close) }
  }
}
