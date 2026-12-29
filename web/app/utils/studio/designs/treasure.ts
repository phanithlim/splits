const COAST = 0.36
const SMALL_COAST = 0.24
const WATER = 34
const WAVES = 70
const HILL = 0.1
const FRAME = 26

// An old sea map. Each route is an island with its path, and the cross is where I stopped.
export const treasureDesign: StudioDesign = {
  name: 'Treasure map',
  style: 'route',
  look: { colour: '#d2451e', tone: 'light', effect: 'none' },
  drawings: ['treasure'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    return tone === 'dark' ? colours : { ...colours, title: '#4a3218', number: '#4a3218', text: '#4a3218', quiet: '#7d6240', artText: '#4a3218', artQuiet: '#7d6240' }
  },
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, {
      letters: { title: 88, amount: 190, figures: 70, date: 44, place: 54, note: 56, mark: 50 },
      fonts: { title: 'written', amount: 'written', figures: 'written', date: 'written', place: 'written', note: 'written', mark: 'written' }
    })
    const top = stackDown(drawing, words, ['title', 'note'], box, box.y, 'middle')
    const row = dateRow(drawing, words, box, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount'], box, row.top)
    const free = { ...box, y: top.end, height: Math.max(200, text.top - 30 * s - top.end) }
    return { floor: { low: text.top, rise: 0 }, widgets: [islandsWidget(drawing, free), ...top.widgets, ...text.widgets, ...row.widgets], card: free }
  },
  drawBackground: (drawing, { floor }) => {
    drawSea(drawing, floor.low)
    return NO_ROOM
  },
  // The words appear like secret ink over a candle.
  enter: ({ pen, moment, zoom }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && share < 1) {
      pen.globalAlpha *= share
      pen.shadowColor = LAMP
      pen.shadowBlur = (1 - share) * 40 * zoom
    }
  }
}

function seaOf(palette: Palette, tone: StudioTone): { paper: string, land: string, ink: string } {
  if (tone === 'dark') {
    return { paper: palette.dark, land: mix(palette.dark, palette.main, 0.34), ink: palette.bright }
  }
  return { paper: mix('#ecdcb4', palette.main, 0.05), land: mix('#f8efd4', palette.main, 0.02), ink: '#6b4a24' }
}

function drawSea({ pen, size, palette, look, moment }: Drawing, low: number) {
  const { paper, ink } = seaOf(palette, look.tone)
  pen.fillStyle = paper
  pen.fillRect(0, 0, size.width, size.height)
  // Old paper is darker at its edges.
  const old = pen.createRadialGradient(size.width / 2, size.height / 2, size.width * 0.3, size.width / 2, size.height / 2, size.height * 0.72)
  old.addColorStop(0, withAlpha(ink, 0))
  old.addColorStop(1, withAlpha(ink, look.tone === 'dark' ? 0.12 : 0.3))
  pen.fillStyle = old
  pen.fillRect(0, 0, size.width, size.height)
  pen.save()
  pen.strokeStyle = withAlpha(ink, 0.28)
  pen.lineWidth = 3
  pen.lineCap = 'round'
  for (let wave = 0; wave < WAVES; wave++) {
    const x = FRAME * 2 + chance(wave + 61) * (size.width - 4 * FRAME) + sway(moment, 0.25) * 6
    const y = FRAME * 2 + chance(wave + 161) * (low - 4 * FRAME)
    pen.beginPath()
    pen.moveTo(x - 20, y)
    pen.quadraticCurveTo(x - 10, y - 12, x, y)
    pen.quadraticCurveTo(x + 10, y - 12, x + 20, y)
    pen.stroke()
  }
  pen.strokeStyle = withAlpha(ink, 0.7)
  pen.lineWidth = 4
  pen.strokeRect(FRAME, FRAME, size.width - 2 * FRAME, size.height - 2 * FRAME)
  pen.lineWidth = 9
  pen.setLineDash([46, 46])
  pen.strokeRect(FRAME + 13, FRAME + 13, size.width - 2 * FRAME - 26, size.height - 2 * FRAME - 26)
  pen.restore()
}

function islandsWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, moment, size, palette, look, colours } = drawing
  const s = size.scale
  // One island needs its own coast around the route, many have small ones.
  const edge = drawing.card.ways.length === 1 ? 130 * s : 40 * s
  const { lines, times, cell } = routeLines(drawing, { x: box.x + edge, y: box.y + edge, width: box.width - 2 * edge, height: box.height - 2 * edge })
  const { land, ink, paper } = seaOf(palette, look.tone)
  const coast = Math.min(210 * s, cell * (lines.length === 1 ? COAST : SMALL_COAST))
  const width = Math.max(3, Math.min(11 * s, cell * 0.03))
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      pen.save()
      pen.translate(x - box.x, y - box.y)
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      const shore = new Path2D()
      lines.forEach(line => shore.addPath(smoothPath(line)))
      // Lines in the shallow water, then the beach, then the land.
      const water = Math.min(WATER * s, coast * 0.24)
      for (const [wider, colour] of [[2, withAlpha(ink, 0.2)], [1.92, paper], [1, withAlpha(ink, 0.36)], [0.9, paper], [0.16, ink], [0, land]] as const) {
        pen.strokeStyle = colour
        pen.fillStyle = colour
        pen.lineWidth = coast + wider * 2 * water
        pen.stroke(shore)
        pen.fill(shore)
      }
      lines.forEach((line, index) => {
        const long = Math.min(0.3, Math.max(0.08, 4 / lines.length))
        const from = index / lines.length * (1 - long)
        const share = lines.length === 1 ? moment.share : appear(moment, from, from + long)
        const spot = emptiestSpot(line)
        // Hills in the sea would be strange.
        if (isInside(line, spot)) {
          drawHills(pen, spot, Math.min(90 * s, cell * HILL), ink)
        }
        const shown = partOfLine(line, share)
        pen.strokeStyle = colours.route
        pen.lineWidth = width
        pen.setLineDash([width * 2, width * 2.1])
        if (shown.length > 1) {
          pen.stroke(smoothPath(shown))
        }
        pen.setLineDash([])
        drawEnds(drawing, line, width, lines.length === 1 ? appear(moment, 0.97, 1) : share)
        const count = Number(times[index])
        const letters = Math.min(60 * s, cell * 0.13)
        if (count > 1 && share === 1 && letters > 22) {
          const text = fitText(pen, `${count}×`, 'written', letters, Infinity)
          drawText(pen, text, spot.x - text.width / 2, spot.y + letters * 1.2, ink)
        }
      })
      if (lines.length === 1) {
        drawCompass(drawing, { x: box.x + box.width - 74 * s, y: box.y + 84 * s }, 74 * s, ink)
      }
      pen.restore()
    }
  }
}

// A line from the spot to the right crosses the edge an odd number of times.
function isInside(line: Spot[], { x, y }: Spot): boolean {
  let inside = false
  let before = line[line.length - 1]
  for (const spot of line) {
    if (before !== undefined && (spot.y > y) !== (before.y > y) && x < (before.x - spot.x) * (y - spot.y) / (before.y - spot.y) + spot.x) {
      inside = !inside
    }
    before = spot
  }
  return inside
}

function drawHills(pen: CanvasRenderingContext2D, { x, y }: Spot, large: number, colour: string) {
  if (large < 8) {
    return
  }
  pen.strokeStyle = colour
  pen.lineWidth = Math.max(2, large * 0.06)
  for (const [aside, share] of [[-0.75, 0.7], [0.7, 0.8], [0, 1]] as const) {
    const wide = large * 0.62 * share
    const middle = x + aside * large
    pen.beginPath()
    pen.moveTo(middle - wide, y)
    pen.quadraticCurveTo(middle - wide * 0.3, y - large * share * 0.5, middle, y - large * share)
    pen.quadraticCurveTo(middle + wide * 0.3, y - large * share * 0.6, middle + wide, y)
    // The shade at one side.
    pen.moveTo(middle + wide * 0.08, y - large * share * 0.7)
    pen.lineTo(middle + wide * 0.4, y - large * 0.12)
    pen.stroke()
  }
}

// A ring where I began, and a cross for the treasure.
function drawEnds({ pen, colours }: Drawing, line: Spot[], width: number, found: number) {
  const [start] = line
  const last = line[line.length - 1]
  if (start === undefined || last === undefined) {
    return
  }
  pen.strokeStyle = colours.route
  pen.lineWidth = width * 0.9
  pen.beginPath()
  pen.arc(start.x, start.y, width * 1.5, 0, Math.PI * 2)
  pen.stroke()
  if (found > 0) {
    const arm = width * 2.9 * springTo(found)
    pen.lineWidth = width * 1.5
    pen.beginPath()
    pen.moveTo(last.x - arm, last.y - arm)
    pen.lineTo(last.x + arm, last.y + arm)
    pen.moveTo(last.x + arm, last.y - arm)
    pen.lineTo(last.x - arm, last.y + arm)
    pen.stroke()
  }
}

// The maps are drawn with north at the top. The needle shakes a little.
function drawCompass({ pen, moment }: Drawing, middle: Spot, r: number, colour: string) {
  pen.save()
  pen.translate(middle.x, middle.y)
  pen.strokeStyle = colour
  pen.fillStyle = colour
  pen.lineWidth = 3
  pen.beginPath()
  pen.arc(0, 0, r * 0.62, 0, Math.PI * 2)
  pen.stroke()
  pen.rotate(sway(moment, 0.3) * 0.12)
  for (let point = 0; point < 8; point++) {
    const long = point % 2 === 0 ? r * 0.92 : r * 0.5
    pen.beginPath()
    pen.moveTo(0, -long)
    pen.lineTo(r * 0.11, -r * 0.11)
    pen.lineTo(0, 0)
    pen.closePath()
    pen.fill()
    pen.beginPath()
    pen.moveTo(0, -long)
    pen.lineTo(-r * 0.11, -r * 0.11)
    pen.lineTo(0, 0)
    pen.stroke()
    pen.rotate(Math.PI / 4)
  }
  const north = fitText(pen, 'N', 'written', r * 0.46, Infinity)
  drawText(pen, north, -north.width / 2, -r * 0.98, colour)
  pen.restore()
}
