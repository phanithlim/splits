const CELLS = 14
const MOST_STATIONS = 12
const CORNER = 0.42
const BENDS = 6
const SMALLEST_TURN = 0.75

interface MetroLine {
  spots: Spot[]
  colour: string
  times: number
}

// My runs as the lines of an underground. They only go straight, or at 45 degrees.
export function metroWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { card, pen, moment, look, palette, size } = drawing
  const s = size.scale
  const { routes } = nearRoutes(card.ways.map(way => way.route))
  const fit = fitRoute(routes.flat(), box)
  const width = (routes.length === 1 ? 24 : 17) * s
  const cell = Math.max(fit.width, fit.height) / CELLS
  const colours = lineColours(palette, look.tone)
  const lines = routes.map((route, index): MetroLine => {
    const way = card.ways.find(candidate => candidate.route === route)
    // Beside each other where they take the same street.
    const aside = (index - (routes.length - 1) / 2) * width * 1.25
    const spots = toMetro(routeLine(route, fit), fit, box, cell).map(spot => ({ x: spot.x + aside * 0.92, y: spot.y + aside * 0.38 }))
    return { spots, colour: String(colours[index % colours.length]), times: way === undefined ? 1 : way.times }
  })
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      pen.save()
      pen.translate(x - box.x, y - box.y)
      for (const { spots, colour } of lines) {
        strokeLine(drawing, straightPath(spots), width * 0.34, withAlpha(colour, 0.28))
        const shown = partOfLine(spots, moment.share)
        if (shown.length > 1) {
          strokeLine(drawing, straightPath(shown), width, colour)
        }
      }
      lines.forEach(line => drawStations(drawing, line, width, lines.length === 1))
      if (moment.share > 0 && moment.share < 1) {
        lines.forEach(line => drawTrain(drawing, line, width))
      }
      pen.restore()
    }
  }
}

// The colour that I chose is the first line.
function lineColours(palette: Palette, tone: StudioTone): string[] {
  const first = tone === 'dark' ? palette.bright : palette.main
  const others = ['#2a6fc9', '#f5a623', '#1e8a55', '#dd3f78', '#6f4bd1', '#12a5a0', '#8a5a3c', '#d2451e']
  return [first, ...others.filter(colour => !isNear(colour, first))]
}

function straightPath(spots: Spot[]): Path2D {
  const path = new Path2D()
  spots.forEach(spot => path.lineTo(spot.x, spot.y))
  return path
}

// Only the corners that matter. All others are nearer to the line than this.
function cornersOf(line: Spot[], reach: number): Spot[] {
  const first = line[0]
  const last = line[line.length - 1]
  if (first === undefined || last === undefined || line.length < 3) {
    return line
  }
  const long = Math.hypot(last.x - first.x, last.y - first.y)
  let farthest = 0
  let corner = 0
  line.forEach((spot, index) => {
    const far = long < 1
      ? Math.hypot(spot.x - first.x, spot.y - first.y)
      : Math.abs((last.x - first.x) * (spot.y - first.y) - (last.y - first.y) * (spot.x - first.x)) / long
    if (far > farthest) {
      farthest = far
      corner = index
    }
  })
  if (farthest <= reach) {
    return [first, last]
  }
  return [...cornersOf(line.slice(0, corner + 1), reach), ...cornersOf(line.slice(corner), reach).slice(1)]
}

function toMetro(line: Spot[], fit: RouteFit, box: Box, cell: number): Spot[] {
  const left = box.x + (box.width - fit.width) / 2
  const top = box.y + (box.height - fit.height) / 2
  const stops: Spot[] = []
  for (const corner of cornersOf(line, cell * SMALLEST_TURN)) {
    const stop = { x: Math.round((corner.x - left) / cell), y: Math.round((corner.y - top) / cell) }
    const before = stops[stops.length - 1]
    if (before === undefined || before.x !== stop.x || before.y !== stop.y) {
      stops.push(stop)
    }
  }
  const spots = withElbows(stops).map(stop => ({ x: left + stop.x * cell, y: top + stop.y * cell }))
  return roundCorners(spots, cell * CORNER)
}

// Between two stops there is one straight and one diagonal part.
function withElbows(stops: Spot[]): Spot[] {
  const all: Spot[] = []
  let heading: Spot = { x: 0, y: 0 }
  for (const stop of stops) {
    const before = all[all.length - 1]
    if (before === undefined) {
      all.push(stop)
      continue
    }
    const wide = stop.x - before.x
    const high = stop.y - before.y
    const both = Math.min(Math.abs(wide), Math.abs(high))
    const diagonal = { x: Math.sign(wide) * both, y: Math.sign(high) * both }
    const straight = { x: wide - diagonal.x, y: high - diagonal.y }
    const isStraightOnly = both === 0
    const isDiagonalOnly = straight.x === 0 && straight.y === 0
    let last = isStraightOnly ? straight : diagonal
    if (!isStraightOnly && !isDiagonalOnly) {
      // It goes on in its old direction as long as it can.
      const isDiagonalFirst = turnTo(heading, diagonal) <= turnTo(heading, straight)
      const first = isDiagonalFirst ? diagonal : straight
      last = isDiagonalFirst ? straight : diagonal
      all.push({ x: before.x + first.x, y: before.y + first.y })
    }
    all.push(stop)
    heading = last
  }
  return all
}

function turnTo(from: Spot, to: Spot): number {
  if (from.x === 0 && from.y === 0) {
    return 0
  }
  const share = (from.x * to.x + from.y * to.y) / Math.hypot(from.x, from.y) / Math.hypot(to.x, to.y)
  return Math.acos(Math.min(1, Math.max(-1, share)))
}

function roundCorners(spots: Spot[], reach: number): Spot[] {
  return spots.flatMap((spot, index) => {
    const before = spots[index - 1]
    const after = spots[index + 1]
    if (before === undefined || after === undefined) {
      return [spot]
    }
    const back = Math.hypot(before.x - spot.x, before.y - spot.y)
    const ahead = Math.hypot(after.x - spot.x, after.y - spot.y)
    const cut = Math.min(reach, back / 2, ahead / 2)
    const from = { x: spot.x + (before.x - spot.x) * cut / back, y: spot.y + (before.y - spot.y) * cut / back }
    const to = { x: spot.x + (after.x - spot.x) * cut / ahead, y: spot.y + (after.y - spot.y) * cut / ahead }
    return Array.from({ length: BENDS + 1 }, (_, step) => {
      const at = step / BENDS
      const rest = 1 - at
      return { x: rest * rest * from.x + 2 * rest * at * spot.x + at * at * to.x, y: rest * rest * from.y + 2 * rest * at * spot.y + at * at * to.y }
    })
  })
}

// One station for each kilometre. Several runs only show where they begin and end.
function drawStations(drawing: Drawing, { spots, times }: MetroLine, width: number, isSingle: boolean) {
  const { pen, card, moment, look, colours, size } = drawing
  const edge = look.tone === 'dark' ? '#0b0e0f' : INK
  const letters = 38 * size.scale
  const station = (spot: Spot, r: number, share: number) => {
    pen.fillStyle = WHITE
    pen.strokeStyle = edge
    pen.lineWidth = width * 0.3
    pen.beginPath()
    pen.arc(spot.x, spot.y, r * springTo(share), 0, Math.PI * 2)
    pen.fill()
    pen.stroke()
  }
  const step = [1, 2, 5, 10, 20].find(km => card.kilometres / km <= MOST_STATIONS)
  if (isSingle && step !== undefined) {
    const middle = { x: spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length, y: spots.reduce((sum, spot) => sum + spot.y, 0) / spots.length }
    for (let km = step; km < card.kilometres; km += step) {
      const at = km / card.kilometres
      const way = partOfLine(spots, at)
      const spot = way[way.length - 1]
      const before = way[way.length - 2]
      const share = appear(moment, at, at + 0.03)
      if (spot === undefined || before === undefined || share === 0) {
        continue
      }
      station(spot, width * 0.52, share)
      // The name is outside of the loop, at a right angle to the line.
      const long = Math.hypot(spot.x - before.x, spot.y - before.y)
      const side = { x: (before.y - spot.y) / long, y: (spot.x - before.x) / long }
      const out = Math.sign(side.x * (spot.x - middle.x) + side.y * (spot.y - middle.y))
      const far = width * 0.9 + letters * 0.62
      const text = fitText(pen, String(km), 'hero', letters, Infinity)
      drawText(pen, text, spot.x + side.x * out * far - text.width / 2, spot.y + side.y * out * far + letters * 0.35, colours.artText)
    }
  }
  const [first] = spots
  const last = spots[spots.length - 1]
  if (first === undefined || last === undefined) {
    return
  }
  if (moment.share === 1) {
    station(last, width * 0.8, 1)
  }
  station(first, width * 0.8, Math.min(1, moment.start * 3))
  if (times > 1) {
    const spot = emptiestSpot(spots)
    const text = fitText(pen, `${times}×`, 'hero', letters * 1.3, Infinity)
    drawText(pen, text, spot.x - text.width / 2, spot.y + letters * 0.45, colours.artText)
  }
}

function drawTrain({ pen, moment, look }: Drawing, { spots, colour }: MetroLine, width: number) {
  const way = partOfLine(spots, moment.share)
  const front = way[way.length - 1]
  const before = way[way.length - 2]
  if (front === undefined || before === undefined) {
    return
  }
  const long = width * 3.4
  const high = width * 1.7
  pen.save()
  pen.translate(front.x, front.y)
  pen.rotate(Math.atan2(front.y - before.y, front.x - before.x))
  pen.fillStyle = WHITE
  pen.strokeStyle = look.tone === 'dark' ? '#0b0e0f' : INK
  pen.lineWidth = width * 0.26
  pen.beginPath()
  pen.roundRect(-long / 2, -high / 2, long, high, [high * 0.25, high * 0.5, high * 0.5, high * 0.25])
  pen.fill()
  pen.stroke()
  pen.fillStyle = colour
  for (let window = 0; window < 3; window++) {
    pen.fillRect(-long * 0.4 + window * long * 0.27, -high * 0.22, long * 0.19, high * 0.44)
  }
  pen.restore()
}
