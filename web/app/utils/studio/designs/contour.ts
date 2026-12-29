const RINGS = 11
const FIRST_RING = 34
const FARTHEST = 1000
const RING_SECONDS = 2.6
const WAVE = 9

// The shape of my route as a hill on a map, with lines around it.
export const contourDesign: StudioDesign = {
  name: 'Contour',
  style: 'route',
  look: { colour: '#12a5a0', tone: 'dark', effect: 'none' },
  drawings: ['route', 'number', 'athlete'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    const line = tone === 'dark' ? WHITE : INK
    // The rings have the colour already, so the words on them do not.
    return { ...colours, art: line, route: line, unit: line, accent: line, note: line, quiet: withAlpha(line, 0.8) }
  },
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const letters = { title: 84, figures: 56 }
    const words = wordWidgets(drawing, { figures: 'stack', letters })
    const corner = words.mark === undefined ? 0 : words.mark.width + 40 * size.scale
    const { title } = wordWidgets(drawing, { widest: box.width - corner, letters })
    const top = stackDown(drawing, { ...words, title }, ['title', 'date', 'note'], box, box.y)
    const widgets = [...top.widgets]
    const bottom = box.y + box.height
    if (words.mark !== undefined) {
      widgets.push(placed(words.mark, box.x + box.width - words.mark.width, box.y))
    }
    let aside = 0
    let high = 0
    if (words.figures !== undefined) {
      aside = words.figures.width + 60 * size.scale
      high = words.figures.height
      widgets.push(placed(words.figures, box.x + box.width - words.figures.width, bottom - high))
    }
    const { amount } = wordWidgets(drawing, { widest: box.width - aside })
    const text = stackUp(drawing, { place: words.place, amount }, ['amount', 'place'], box, bottom)
    widgets.push(...text.widgets)
    const floor = { low: Math.min(text.top, bottom - high) - 80 * size.scale, rise: 0 }
    const free = { ...box, y: top.end + 30, height: Math.max(80, floor.low - top.end - 30) }
    const art = artWidget(drawing, free, floor)
    if (art !== undefined) {
      const drawArt = art.draw
      widgets.unshift({
        ...art,
        draw: (x, y) => {
          drawRings(drawing, free, art, x, y)
          drawArt(x, y)
        }
      })
    }
    return { floor, widgets }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = look.tone === 'dark' ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  // The words come up and float on the waves.
  enter: ({ pen, size, moment }, part) => {
    if (part.name !== 'art') {
      const share = slowDown(comeIn(moment, part.name))
      // Each one is on another part of the wave, and still in a picture.
      const place = part.x / size.width * 2
      const wave = Math.cos(place) * sway(moment, 1 / RING_SECONDS) * WAVE
      pen.globalAlpha *= share
      pen.translate(0, wave + (1 - share) * 70)
    }
  }
}

// In the video the hill grows with my way, and its rings walk away from the route like waves.
function drawRings(drawing: Drawing, free: Box, art: PlacedWidget, x: number, y: number) {
  const { pen, palette, look, moment, card } = drawing
  const isDark = look.tone === 'dark'
  const far = isDark ? palette.dark : palette.pale
  const near = mix(far, isDark ? palette.main : palette.deep, isDark ? 0.75 : 0.45)
  const { lines, width } = look.drawing === 'route' ? routeLines(drawing, free) : { lines: [], width: 0 }
  // As one path, because a year has very many.
  const ways = new Path2D()
  lines.forEach(line => ways.addPath(smoothPath(line)))
  const digits = look.drawing === 'number' && card.year !== null ? yearDigits(card.year.year, free).digits : []

  const grown = slowDown(moment.share)

  pen.save()
  pen.translate(x - art.x, y - art.y)
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  for (let ring = RINGS; ring >= 0; ring--) {
    const step = (ring + moment.second / RING_SECONDS % 1) / RINGS
    // Close together at the route, and wider further away.
    const more = (FIRST_RING * step * RINGS * 0.75 + (FARTHEST - FIRST_RING * RINGS * 0.75) * step ** 2.2) * grown
    const colour = mix(near, far, Math.min(1, step) ** 0.6)
    pen.strokeStyle = colour
    pen.fillStyle = colour
    pen.lineWidth = width + 2 * more
    pen.stroke(ways)
    for (const part of digits) {
      drawText(pen, fitText(pen, part.text, 'hero', part.letters, Infinity), part.x, part.y, colour)
      pen.strokeText(part.text, part.x, part.y)
    }
    if (look.drawing === 'athlete') {
      drawAthlete(drawing, card.sport, art.x, art.y + art.height, art.width, more, colour)
    }
  }
  pen.restore()
}
