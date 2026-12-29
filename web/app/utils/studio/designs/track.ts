const EDGE = 40
const LANES_WIDE = 0.17
const WIDEST_LANE = 46
const INFIELD = 26
// The slowest lane goes only so far around.
const SHORTEST_WAY = 0.3
const LONGEST_WAY = 0.94
const LANE_STEP = 9

// A running track from above. Each kilometre has its own lane, and the fastest one gets the furthest.
export const trackDesign: StudioDesign = {
  name: 'Track',
  style: 'graph',
  look: { colour: '#d2451e', tone: 'dark', effect: 'none' },
  drawings: ['lanes'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => ({ ...toneColours(palette, tone), flake: palette.onMain }),
  layOut: (drawing) => {
    const { size, card } = drawing
    const top = size.top * 0.72
    const track = { x: EDGE, y: top, width: size.width - 2 * EDGE, height: size.height - top - size.bottom * 0.72 }
    const lane = Math.min(WIDEST_LANE, track.width * LANES_WIDE / card.parts.length)
    const infield = inset(track, lane * card.parts.length + INFIELD)
    const bend = infield.width * 0.27
    const box = { x: infield.x + infield.width * 0.06, y: infield.y + bend, width: infield.width * 0.88, height: infield.height - 2 * bend }
    const words = wordWidgets(drawing, { widest: box.width, letters: { title: 62, amount: 250, date: 34, figures: 46 }, figures: 'row', amount: 'above' })
    const text = stackDown(drawing, words, ['note', 'title', 'amount', 'figures', 'place', 'date', 'mark'], box, 0, 'middle')
    const last = text.widgets[text.widgets.length - 1]
    const high = last === undefined ? 0 : last.y + last.height
    const start = box.y + (box.height - high) / 2
    const lanes: PlacedWidget = { name: 'art', ...track, draw: (x, y) => drawLanes(drawing, { ...track, x, y }, lane) }
    return {
      floor: { low: track.y + track.height, rise: 0 },
      widgets: [lanes, ...text.widgets.map(widget => ({ ...widget, y: widget.y + start }))],
      card: track
    }
  },
  drawBackground: ({ pen, size, palette }) => {
    pen.fillStyle = palette.main
    pen.fillRect(0, 0, size.width, size.height)
    // The small stones of the ground.
    pen.fillStyle = withAlpha(palette.onMain, 0.09)
    const stones = new Path2D()
    for (let stone = 0; stone < 900; stone++) {
      stones.rect(chance(stone) * size.width, chance(stone + 1000) * size.height, 3, 3)
    }
    pen.fill(stones)
    return NO_ROOM
  },
  // The words run around the bend.
  enter: ({ pen, moment }, part, { card }) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && card !== undefined) {
      pen.globalAlpha *= Math.min(1, share * 2)
      turnAround(pen, middleOf(card), (1 - slowDown(share)) * -1.2)
    }
  }
}

function inset({ x, y, width, height }: Box, by: number): Box {
  return { x: x + by, y: y + by, width: width - 2 * by, height: height - 2 * by }
}

// Once around from the middle of the right side, against the clock like in a stadium.
function laneLine({ x, y, width, height }: Box): Spot[] {
  const r = width / 2
  const side = Math.max(0, height - width)
  const middle = { x: x + r, top: y + r, low: y + r + side }
  const line: Spot[] = []
  const straight = (at: number, from: number, to: number) => {
    const steps = Math.max(1, Math.round(Math.abs(to - from) / LANE_STEP))
    for (let step = 0; step < steps; step++) {
      line.push({ x: at, y: from + (to - from) * step / steps })
    }
  }
  const bend = (centre: number, from: number) => {
    const steps = Math.round(Math.PI * r / LANE_STEP)
    for (let step = 0; step < steps; step++) {
      const angle = from - Math.PI * step / steps
      line.push({ x: middle.x + Math.cos(angle) * r, y: centre + Math.sin(angle) * r })
    }
  }
  const start = middle.top + side / 2
  straight(x + width, start, middle.top)
  bend(middle.top, 0)
  straight(x, middle.top, middle.low)
  bend(middle.low, Math.PI)
  straight(x + width, middle.low, start)
  return line
}

function drawLanes({ pen, card, palette, look, moment }: Drawing, track: Box, lane: number) {
  const { parts } = card
  const isDark = look.tone === 'dark'
  const best = Math.max(...parts.map(part => part.high))
  const hasBest = parts.some(part => part.high < best)
  const letters = Math.min(26, lane * 0.66)
  const field = inset(track, lane * parts.length + INFIELD / 2)
  pen.save()
  pen.fillStyle = isDark ? palette.dark : palette.pale
  pen.beginPath()
  pen.roundRect(field.x, field.y, field.width, field.height, field.width / 2)
  pen.fill()

  pen.lineCap = 'round'
  parts.forEach((part, index) => {
    const line = laneLine(inset(track, (index + 0.5) * lane))
    const way = SHORTEST_WAY + part.high * (LONGEST_WAY - SHORTEST_WAY)
    const shown = partOfLine(line, way * moment.share)
    const path = new Path2D()
    shown.forEach(spot => path.lineTo(spot.x, spot.y))
    const isBest = hasBest && part.high === best
    const colour = isBest ? LAMP : palette.onMain
    pen.strokeStyle = withAlpha(palette.onMain, 0.16)
    pen.lineWidth = lane * 0.62
    pen.stroke(new Path2D(`M${line.map(spot => `${spot.x} ${spot.y}`).join('L')}Z`))
    pen.strokeStyle = contrast(colour, palette.main) < 1.35 ? INK : colour
    if (part.value !== '' && shown.length > 1) {
      pen.stroke(path)
    }
    // The number of the lane stands behind its start.
    const [start] = line
    if (start !== undefined) {
      const name = fitText(pen, part.short, 'strong', letters, lane * 1.6)
      pen.save()
      pen.translate(start.x, start.y + lane * 0.75 + letters * 0.3)
      pen.rotate(-Math.PI / 2)
      drawText(pen, name, -name.width, letters * 0.35, palette.onMain)
      pen.restore()
    }
  })
  pen.restore()
}
