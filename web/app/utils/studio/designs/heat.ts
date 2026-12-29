const WORDS = 610
const GLOW = 22
const CORE = 5
const HEAD = 9
const STREETS = 0.42

// All my runs of one place over each other. The streets that I run most shine the most.
export const heatDesign: StudioDesign = {
  name: 'Heat map',
  style: 'route',
  look: { colour: '#d2451e', tone: 'dark', effect: 'none' },
  drawings: ['heat'],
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
    const words = wordWidgets(drawing)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, row.top)
    const note = stackDown(drawing, words, ['note'], box, box.y)
    const free = heatBox(size)
    const widgets = [heatWidget(drawing, free), ...note.widgets, ...row.widgets, ...text.widgets]
    return { floor: { low: free.y + free.height, rise: 0 }, widgets }
  },
  drawBackground: (drawing) => {
    const { pen, size, palette, look } = drawing
    pen.fillStyle = look.tone === 'dark' ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    drawStreets(drawing, STREETS)
    return NO_ROOM
  },
  // The words get warm slowly, one after the other.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      const share = slowDown(comeIn(moment, part.name))
      pen.globalAlpha *= share
      pen.translate(0, (1 - share) * 34)
    }
  }
}

// The streets must stay still when I hide a line of text.
export function heatBox(size: PictureSize): Box {
  const top = size.top * 0.75
  return { x: size.side, y: top, width: size.width - 2 * size.side, height: size.height - size.bottom - WORDS * size.scale - top }
}

function heatWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { card, pen, size, moment, palette, look } = drawing
  const { routes, corners } = nearRoutes(card.routes)
  const fit = fitRoute(corners, box)
  const lines = routes.map(route => routeLine(route, fit))
  const isDark = look.tone === 'dark'
  const behind = isDark ? palette.dark : palette.pale
  // A single run must be seen too, and a hundred must not be white everywhere.
  const strength = Math.min(0.85, Math.max(0.34, 1.7 / Math.sqrt(lines.length)))
  const long = Math.min(0.5, Math.max(0.05, 3 / lines.length))
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      const heads: Spot[] = []
      pen.translate(x - box.x, y - box.y)
      pen.save()
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      pen.strokeStyle = palette.main
      // Light on light gets brighter, and ink on ink darker.
      pen.globalCompositeOperation = isDark ? 'lighter' : 'multiply'
      const strongest = pen.globalAlpha
      lines.forEach((line, index) => {
        const from = index / lines.length * (1 - long)
        const share = appear(moment, from, from + long)
        const shown = partOfLine(line, share)
        const last = shown[shown.length - 1]
        if (share === 0 || last === undefined) {
          return
        }
        const path = smoothPath(shown)
        pen.globalAlpha = strongest * strength * 0.2
        pen.lineWidth = GLOW
        pen.stroke(path)
        pen.globalAlpha = strongest * strength
        pen.lineWidth = CORE
        pen.stroke(path)
        if (share < 1) {
          heads.push(last)
        }
      })
      pen.restore()
      heads.forEach(head => drawHead(drawing, head, isDark ? WHITE : palette.deep, 0.5, HEAD))
      // A long run goes on behind the words, and there it must be calm.
      const low = (box.y + box.height) / size.height
      fillShade(drawing, behind, [[0, 0.9], [size.top / size.height * 0.9, 0], [low * 0.94, 0], [low + (1 - low) * 0.16, 0.93], [1, 1]])
    }
  }
}
