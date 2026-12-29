// How the camera looks down, and how fast it goes around.
const LOOK_DOWN = 0.62
const TURNS_PER_SECOND = 0.055
const WALL_SHARE = 0.34
const LOWEST_WALL = 0.16
const PIECES = 230
const SQUARE: Box = { x: 0, y: 0, width: 900, height: 900 }
const RUNNER = 120

interface Wall {
  line: Spot[]
  low: number
  // The height at each share of the way.
  highAt: (at: number) => number
  colour: string
}

interface Camera {
  middle: Spot
  scale: number
  turn: number
}

// One route is a wall of effort. Several lie over each other like floors, the first one at the bottom.
export function ribbonWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { card, moment, palette, look } = drawing
  const routes = pickEvenly(card.routes, MOST_PARTS)
  const tall = box.height * WALL_SHARE
  const isDark = look.tone === 'dark'
  const strong = isDark ? palette.bright : palette.main
  const lines = routes.map((route) => {
    const fit = fitRoute(route, SQUARE)
    return routeLine(route, fit).map(spot => ({ x: spot.x - SQUARE.width / 2, y: spot.y - SQUARE.height / 2 }))
  })
  const far = Math.max(1, ...lines.flat().map(spot => Math.hypot(spot.x, spot.y)))
  const scale = Math.min(box.width / 2, (box.height - tall) / 2 / LOOK_DOWN) / far
  const step = tall / Math.max(1, lines.length)
  const walls = lines.map((line, index): Wall => {
    if (lines.length === 1) {
      return { line, low: 0, highAt: at => tall * (LOWEST_WALL + highAt(card.effort, at) * (1 - LOWEST_WALL)), colour: strong }
    }
    const colour = mix(isDark ? palette.dark : palette.pale, strong, 0.35 + 0.65 * (index + 1) / lines.length)
    return { line, low: index * step, highAt: () => step * 0.62, colour }
  })
  const [first] = lines
  const camera = {
    middle: { x: box.width / 2, y: box.height - far * scale * LOOK_DOWN },
    scale,
    turn: (first === undefined ? 0 : widestTurn(first)) + (moment.second - FINISHED.second) * TURNS_PER_SECOND * Math.PI * 2
  }
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      const { pen } = drawing
      pen.save()
      pen.translate(x, y)
      drawFloor(drawing, camera, far * scale)
      walls.forEach((wall, index) => {
        const from = index / walls.length * 0.8
        drawWall(drawing, wall, camera, walls.length === 1 ? moment.share : appear(moment, from, from + 0.2))
      })
      pen.restore()
    }
  }
}

// So a long route lies across the picture when the camera stands still.
function widestTurn(line: Spot[]): number {
  let wide = 0
  let high = 0
  let both = 0
  for (const spot of line) {
    wide += spot.x * spot.x
    high += spot.y * spot.y
    both += spot.x * spot.y
  }
  return -0.5 * Math.atan2(2 * both, wide - high) + 0.25
}

function seen({ middle, scale, turn }: Camera, spot: Spot, up: number): Spot & { depth: number } {
  const right = spot.x * Math.cos(turn) - spot.y * Math.sin(turn)
  const depth = spot.x * Math.sin(turn) + spot.y * Math.cos(turn)
  return { x: middle.x + right * scale, y: middle.y + depth * scale * LOOK_DOWN - up * 0.8, depth }
}

function drawFloor({ pen, colours }: Drawing, { middle }: Camera, far: number) {
  pen.save()
  pen.globalAlpha *= 0.3
  pen.strokeStyle = colours.artQuiet
  pen.lineWidth = 2
  for (const share of [0.36, 0.68, 1]) {
    pen.beginPath()
    pen.ellipse(middle.x, middle.y, far * share, far * share * LOOK_DOWN, 0, 0, Math.PI * 2)
    pen.stroke()
  }
  pen.restore()
}

function drawWall(drawing: Drawing, { line, low, highAt: heightAt, colour }: Wall, camera: Camera, share: number) {
  const { pen, look, card, moment } = drawing
  const count = Math.min(PIECES, line.length - 1)
  const spotAt = (piece: number) => line[Math.round(piece / count * (line.length - 1))]
  const isDark = look.tone === 'dark'
  const shade = isDark ? '#000000' : INK
  const edge = isDark ? mix(colour, WHITE, 0.5) : mix(colour, INK, 0.3)
  const pieces: { depth: number, path: Path2D, top: Path2D, side: CanvasGradient }[] = []
  for (let piece = 0; piece < count * share; piece++) {
    const from = spotAt(piece)
    const to = spotAt(piece + 1)
    if (from === undefined || to === undefined) {
      continue
    }
    const corners = [
      seen(camera, from, low), seen(camera, to, low),
      seen(camera, to, low + heightAt((piece + 1) / count)), seen(camera, from, low + heightAt(piece / count))
    ] as const
    const path = new Path2D()
    corners.forEach(corner => path.lineTo(corner.x, corner.y))
    path.closePath()
    const top = new Path2D()
    top.moveTo(corners[3].x, corners[3].y)
    top.lineTo(corners[2].x, corners[2].y)
    // A piece that looks to the camera is brighter.
    const wide = Math.abs(corners[1].x - corners[0].x)
    const facing = wide / Math.max(1, Math.hypot(wide, corners[1].depth * camera.scale - corners[0].depth * camera.scale))
    const light = mix(colour, shade, 0.45 - 0.4 * facing)
    const side = pen.createLinearGradient(0, corners[3].y, 0, corners[0].y)
    side.addColorStop(0, light)
    side.addColorStop(1, mix(light, shade, 0.62))
    pieces.push({ depth: corners[0].depth + corners[1].depth, path, top, side })
  }
  pen.save()
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  // From the back to the front.
  pieces.sort((one, other) => one.depth - other.depth)
  for (const { path, top, side } of pieces) {
    pen.fillStyle = side
    pen.strokeStyle = side
    pen.lineWidth = 1.5
    pen.fill(path)
    pen.stroke(path)
    pen.strokeStyle = edge
    pen.lineWidth = 7
    pen.stroke(top)
  }
  pen.restore()
  const me = spotAt(Math.floor(count * share))
  if (me !== undefined && share > 0 && moment.share < 1 && share < 1) {
    const spot = seen(camera, me, low + heightAt(share))
    drawAthlete(drawing, card.sport, spot.x - RUNNER / 2, spot.y + 3, RUNNER, 0, isDark ? WHITE : INK)
  }
}
