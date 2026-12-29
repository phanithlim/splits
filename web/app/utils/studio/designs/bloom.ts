const TURNS_PER_SECOND = 0.012
const MIDDLE = 0.36
const SHORTEST = 0.42
const OPENS = 0.16

interface Petal {
  line: Spot[]
  // From the start to the farthest place of the run.
  turn: number
  angle: number
  long: number
  at: number
  colour: string
}

// Each run is a petal that grows out of the middle. A longer run is a longer petal.
export const bloomDesign: StudioDesign = {
  name: 'Flower',
  style: 'route',
  look: { colour: '#dd3f78', tone: 'dark', effect: 'none' },
  drawings: ['bloom'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { figures: 'row' })
    const top = stackDown(drawing, words, ['note', 'title'], box, box.y, 'middle')
    const last = stackUp(drawing, words, ['mark', 'date'], box, box.y + box.height, 'middle')
    const text = stackUp(drawing, words, ['place', 'figures'], box, last.top - 48 * size.scale, 'middle')
    const free = { x: 24, y: top.end, width: size.width - 48, height: Math.max(200, text.top - 40 * size.scale - top.end) }
    const reach = Math.min(free.width, free.height) / 2
    const widgets = [bloomWidget(drawing, free, reach), ...top.widgets, ...last.widgets, ...text.widgets]
    const { amount } = wordWidgets(drawing, { widest: reach * MIDDLE * 1.6, letters: { amount: 170 }, amount: 'above' })
    if (amount !== undefined) {
      widgets.push(inMiddle(free, amount))
    }
    return { floor: { low: free.y + free.height, rise: 0 }, widgets, card: free }
  },
  drawBackground: ({ pen, size, palette, look }, { card }) => {
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    if (card !== undefined) {
      const middle = middleOf(card)
      const light = pen.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, size.width * 0.85)
      light.addColorStop(0, withAlpha(palette.main, isDark ? 0.42 : 0.24))
      light.addColorStop(1, withAlpha(palette.main, 0))
      pen.fillStyle = light
      pen.fillRect(0, 0, size.width, size.height)
    }
    return NO_ROOM
  },
  // The words open with the petals.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name === 'amount') {
      turnAround(pen, middleOf(part), 0, springTo(share))
    } else if (part.name !== 'art') {
      openOut(pen, part, slowDown(share))
    }
  }
}

function petalsOf({ card, palette, look }: Drawing, reach: number): Petal[] {
  const isDark = look.tone === 'dark'
  const first = isDark ? palette.bright : palette.main
  // The colour goes through the year, so the last runs are not like the first.
  const last = isDark ? (isNear(palette.bright, LAMP) ? WHITE : LAMP) : mix(palette.deep, INK, 0.4)
  const ways = card.routes.map((route) => {
    const [start = { x: 0, y: 0 }] = route
    let end = start
    for (const spot of route) {
      if (Math.hypot(spot.x - start.x, spot.y - start.y) > Math.hypot(end.x - start.x, end.y - start.y)) {
        end = spot
      }
    }
    return { route, start, turn: Math.atan2(end.y - start.y, end.x - start.x), far: Math.hypot(end.x - start.x, end.y - start.y) }
  })
  const farthest = Math.max(...ways.map(way => way.far))
  const room = reach * (1 - MIDDLE)
  const petals = ways.map(({ route, start, turn, far }, index): Petal => {
    const long = room * (SHORTEST + (1 - SHORTEST) * Math.sqrt(far / farthest))
    const scale = far === 0 ? 0 : long / far
    const line = routeLine(route, { scale, x: -start.x * scale, y: -start.y * scale, width: long, height: long })
    const at = index / ways.length
    return { line, turn, angle: at * Math.PI * 2 - Math.PI / 2, long, at, colour: mix(first, last, at * 0.8) }
  })
  // The long ones are behind, like in a real flower.
  return petals.sort((one, other) => other.long - one.long)
}

function bloomWidget(drawing: Drawing, box: Box, reach: number): PlacedWidget {
  const { pen, moment, palette, look } = drawing
  const petals = petalsOf(drawing, reach)
  const isDark = look.tone === 'dark'
  const width = Math.min(9, Math.max(3, 60 / Math.sqrt(petals.length) * reach / 500 * 0.6))
  const spin = (moment.second - FINISHED.second) * TURNS_PER_SECOND * Math.PI * 2
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      pen.save()
      pen.translate(x + box.width / 2, y + box.height / 2)
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      const strongest = pen.globalAlpha
      for (const { line, turn, angle, at, colour } of petals) {
        const from = at * (1 - OPENS)
        const open = appear(moment, from, from + OPENS)
        if (open === 0) {
          continue
        }
        const path = smoothPath(line)
        pen.save()
        pen.rotate(angle + spin - (1 - slowDown(open)) * 0.6)
        pen.translate(reach * MIDDLE, 0)
        pen.rotate(-turn)
        const size = Math.max(0.001, springTo(open))
        pen.scale(size, size)
        pen.fillStyle = colour
        pen.globalAlpha = strongest * (isDark ? 0.13 : 0.1)
        pen.fill(path)
        pen.globalAlpha = strongest * 0.92
        pen.strokeStyle = colour
        pen.lineWidth = width
        pen.stroke(path)
        pen.restore()
      }
      // The number stands on a calm middle.
      pen.fillStyle = isDark ? mix(palette.dark, palette.main, 0.12) : palette.pale
      pen.beginPath()
      pen.arc(0, 0, reach * MIDDLE * 0.97, 0, Math.PI * 2)
      pen.fill()
      pen.restore()
    }
  }
}
