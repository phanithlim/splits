const THINNEST_ROUTE = 7
const ATHLETE = 620
const SMALL_ART = 420
const MOST_ROUTES = 400
const MOST_LIT_ROUTES = 40
const SHORTEST_SHARE = 0.05
const UNIT: Box = { x: 0, y: 0, width: 1, height: 1 }
const LONGEST_CELL = 1.35
const THINNEST = 0.05
const CELL_SPACE = 0.11
const LARGEST_TIMES = 64
const SMALLEST_TIMES = 24
const MOST_SPORTS = 4

// The drawing that I chose, in its box. An athlete stands on the floor.
export function artWidget(drawing: Drawing, box: Box, floor: PictureFloor): PlacedWidget | undefined {
  const { card, look, photo, choices } = drawing
  // A photo shows me already, so the drawing goes to the corner. Neon lies on the photo.
  const isSmall = photo !== null && choices.design !== 'neon'
  const small = Math.min(SMALL_ART, box.height)
  const corner = { x: box.x + box.width - small, y: box.y, width: small, height: small }

  switch (look.drawing) {
    case 'none':
      return undefined
    case 'route':
      return routesWidget(drawing, isSmall && card.ways.length === 1 ? corner : box)
    case 'columns':
      return columnsWidget(drawing, box)
    case 'rows':
      return rowsWidget(drawing, box)
    case 'ring':
      return ringWidget(drawing, box)
    case 'sports':
      return sportsWidget(drawing, card.sports.slice(0, MOST_SPORTS), box)
    case 'athlete':
      return isSmall ? athleteWidget(drawing, corner, { low: corner.y + corner.height, rise: 0 }) : athleteWidget(drawing, box, floor)
    default:
      return card.year === null ? undefined : yearWidget(drawing, card.year, box, floor.low - floor.rise * groundAt(drawing, 0.08))
  }
}

function athleteWidget(drawing: Drawing, box: Box, floor: PictureFloor): PlacedWidget {
  const { card, size, pen, colours, moment } = drawing
  const height = Math.min(ATHLETE, box.width, floor.low - floor.rise - box.y)
  const ground = floor.rise === 0 ? floor.low : floor.low - floor.rise * groundAt(drawing, height * 0.32 / size.width)
  return {
    name: 'art',
    width: height,
    height,
    x: box.x + (box.width - height) / 2,
    y: ground - height,
    draw: (x, y) => {
      const hop = moment.share < 1 ? Math.abs(Math.sin(moment.second * 5)) * height * 0.05 : 0
      pen.save()
      setGlow(drawing, colours.art, 40)
      drawAthlete(drawing, card.sport, x, y + height - hop, height)
      pen.restore()
    }
  }
}

// As many columns as make the routes the largest. A cell is never much longer than it is wide.
function gridOf(routes: Spot[][], box: Box): { columns: number, wide: number, high: number } {
  // Of each route in a box of one by one.
  const sizes = routes.map(route => fitRoute(route, UNIT))
  let best = { columns: 1, wide: 0, high: 0 }
  let largest = 0
  for (let columns = 1; columns <= routes.length; columns++) {
    const free = { x: box.width / columns, y: box.height / Math.ceil(routes.length / columns) }
    const wide = Math.min(free.x, free.y * LONGEST_CELL)
    const high = Math.min(free.y, free.x * LONGEST_CELL)
    const size = sizes.reduce((sum, { width, height }) => sum + Math.min(wide / Math.max(width, THINNEST), high / Math.max(height, THINNEST)), 0)
    if (size > largest) {
      largest = size
      best = { columns, wide, high }
    }
  }
  return best
}

export interface PlacedRoutes {
  lines: Spot[][]
  // How often I ran each.
  times: number[]
  width: number
  // The room of each route.
  cell: number
  box: Box
}

// Lamps and sparks are drawn one by one, so a year of them would be slow.
function mostRoutes({ design, look }: Drawing): number {
  return design.line === 'lamps' || design.line === 'sparkler' || look.effect === 'lights' ? MOST_LIT_ROUTES : MOST_ROUTES
}

// Where each way lies when the drawing is at its own place.
export function routeLines(drawing: Drawing, box: Box): PlacedRoutes {
  const ways = pickEvenly(drawing.card.ways, mostRoutes(drawing))
  const times = ways.map(way => way.times)
  const [first] = ways
  if (first !== undefined && ways.length === 1) {
    const fit = fitRoute(first.route, box)
    const around = { x: box.x + (box.width - fit.width) / 2, y: box.y + (box.height - fit.height) / 2, width: fit.width, height: fit.height }
    const cell = Math.min(box.width, box.height)
    return { lines: [routeLine(first.route, fit)], times, width: Math.max(THINNEST_ROUTE, cell * 0.021), cell, box: around }
  }
  const { columns, wide, high } = gridOf(ways.map(way => way.route), box)
  const rows = Math.ceil(ways.length / columns)
  const cell = Math.min(wide, high)
  const around = { x: box.x + (box.width - wide * columns) / 2, y: box.y + (box.height - high * rows) / 2, width: wide * columns, height: high * rows }
  const lines = ways.map(({ route }, index) => {
    const row = Math.floor(index / columns)
    // The last row can be shorter. It stands in the middle.
    const inRow = row === rows - 1 ? ways.length - row * columns : columns
    const left = around.x + (around.width - inRow * wide) / 2
    const space = cell * CELL_SPACE
    return routeLine(route, fitRoute(route, {
      x: left + (index % columns) * wide + space, y: around.y + row * high + space, width: wide - 2 * space, height: high - 2 * space
    }))
  })
  return { lines, times, width: Math.max(cell * 0.026, Math.min(5, cell * 0.045)), cell, box: around }
}

function routesWidget(drawing: Drawing, wanted: Box): PlacedWidget {
  const { moment, pen, colours, design } = drawing
  const { lines, times, width, cell, box } = routeLines(drawing, wanted)
  // Many finished lines are drawn as one, which is much faster.
  const canJoin = lines.length > 1 && (design.line === 'plain' || design.line === 'glow' || design.line === 'tube') && lampPlace(drawing) !== 'route'
  const long = Math.min(0.2, Math.max(SHORTEST_SHARE, 4 / lines.length))
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      const done = new Path2D()
      pen.save()
      pen.translate(x - box.x, y - box.y)
      lines.forEach((line, index) => {
        // Several routes come one after the other.
        const from = index / lines.length * (1 - long)
        const share = lines.length === 1 ? moment.share : appear(moment, from, from + long)
        if (canJoin && share === 1) {
          done.addPath(smoothPath(line))
        } else {
          strokeRoute(drawing, line, width, share)
        }
        drawTimes(drawing, line, Number(times[index]), cell, share)
      })
      if (canJoin) {
        strokeLine(drawing, done, width, colours.route)
      }
      pen.restore()
    }
  }
}

// Like 3×, where the route leaves the most room.
function drawTimes({ pen, colours }: Drawing, line: Spot[], times: number, cell: number, share: number) {
  const letters = Math.min(LARGEST_TIMES, cell * 0.15)
  if (times < 2 || share < 1 || letters < SMALLEST_TIMES) {
    return
  }
  const spot = emptiestSpot(line)
  const text = fitText(pen, `${times}×`, 'strong', letters, Infinity)
  drawText(pen, text, spot.x - text.width / 2, spot.y + letters * 0.36, colours.artText)
}
