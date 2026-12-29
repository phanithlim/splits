// The map must stay still when I hide a line of text.
const WORDS = 495
const FOOT = 345
// The camera is close to me on the way, and goes up at the finish.
const CLOSE = 0.8
const GOES_UP = 0.72

// The real streets around my route, by night or by day.
export const mapDesign: StudioDesign = {
  name: 'Map',
  style: 'route',
  look: { colour: '#f5a623', tone: 'dark', effect: 'none' },
  drawings: ['route'],
  line: 'glow',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size, choices } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { amount: 220 } })
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, words, ['place'], box, row.top)
    const floor = { low: foot.top - 52 * s, rise: size.height * 0.085 }
    const top = stackDown(drawing, words, ['note', 'title', 'amount', 'figures'], box, box.y)
    const widgets = [...row.widgets, ...foot.widgets, ...top.widgets]
    if (!choices.hidden.includes('effort')) {
      widgets.unshift(placed(effortWidget(drawing, box.width, floor.rise, true), box.x, floor.low - floor.rise))
    }
    const free = mapBox(size)
    const art = artWidget(drawing, free, { low: free.y + free.height, rise: 0 })
    if (art !== undefined) {
      const drawArt = art.draw
      widgets.unshift({
        ...art,
        draw: (x, y) => {
          drawArt(x, y)
          coverWay(drawing)
        }
      })
    }
    return { floor, widgets }
  },
  drawBackground: (drawing) => {
    const { pen, size, streets, palette, look } = drawing
    const isDark = look.tone === 'dark'
    const behind = isDark ? palette.dark : palette.pale
    pen.fillStyle = behind
    pen.fillRect(0, 0, size.width, size.height)
    if (streets === null) {
      return NO_ROOM
    }
    pen.save()
    followWay(drawing)
    drawStreets(drawing, 1)
    pen.restore()
    // Calm behind the words, open around the route.
    const box = mapBox(size)
    const from = box.y / size.height
    const to = (box.y + box.height) / size.height
    fillShade(drawing, behind, [[0, 0.96], [from * 0.6, 0.82], [from, 0.1], [to, 0.1], [to + (1 - to) * 0.4, 0.86], [1, 0.97]])
    return NO_ROOM
  },
  enter: (drawing, part) => {
    if (part.name === 'art') {
      followWay(drawing)
    } else if (part.name !== 'effort') {
      writeOut(drawing.pen, part, slowDown(comeIn(drawing.moment, part.name)))
    }
  }
}

function closeness({ moment }: Drawing): number {
  const up = appear(moment, GOES_UP, 1)
  return 1 - up * up * (3 - 2 * up)
}

// The streets and the route move together, so I am always near the middle.
function followWay(drawing: Drawing) {
  const { pen, size, moment } = drawing
  const close = closeness(drawing)
  const [line] = routeLines(drawing, mapBox(size)).lines
  if (close === 0 || line === undefined) {
    return
  }
  const way = partOfLine(line, moment.share)
  const me = way[way.length - 1]
  if (me === undefined) {
    return
  }
  const zoom = 1 + CLOSE * close
  const middle = middleOf(mapBox(size))
  // There are no streets behind the edges of the picture.
  const from = { x: middle.x / zoom, y: middle.y / zoom }
  const to = { x: size.width - (size.width - middle.x) / zoom, y: size.height - (size.height - middle.y) / zoom }
  const x = Math.min(to.x, Math.max(from.x, middle.x + (me.x - middle.x) * close))
  const y = Math.min(to.y, Math.max(from.y, middle.y + (me.y - middle.y) * close))
  pen.translate(middle.x, middle.y)
  pen.scale(zoom, zoom)
  pen.translate(-x, -y)
}

// From near, the way can be so long that it lies behind the words.
function coverWay(drawing: Drawing) {
  const { pen, size, palette, look, zoom } = drawing
  const close = closeness(drawing)
  if (close === 0) {
    return
  }
  const box = mapBox(size)
  const from = box.y / size.height
  const to = (box.y + box.height) / size.height
  pen.save()
  pen.setTransform(zoom, 0, 0, zoom, 0, 0)
  pen.globalAlpha = close
  fillShade(drawing, look.tone === 'dark' ? palette.dark : palette.pale, [[0, 1], [from * 0.72, 0.96], [from * 1.2, 0], [to * 0.92, 0], [to + (1 - to) * 0.3, 0.96], [1, 1]])
  pen.restore()
}

export function mapBox(size: PictureSize): Box {
  const top = size.top + WORDS * size.scale
  const low = size.height - size.bottom - FOOT * size.scale
  return { x: size.side + 20, y: top, width: size.width - 2 * size.side - 40, height: low - top }
}
