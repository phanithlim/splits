const EFFORT_PEN = 7
const HEAD = 17
const LIGHT_AREA = 0.4
const MOST_DOTS = 24
const FEW_KM = 5

// Light around the line, for the pictures of the night.
function isGlowing({ design, look }: Drawing): boolean {
  return design.line === 'tube' || (design.line !== 'plain' && design.line !== 'lamps' && look.tone === 'dark')
}

export function strokeLine(drawing: Drawing, path: Path2D, width: number, colour: string) {
  const { pen, zoom, design } = drawing
  pen.save()
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.strokeStyle = colour
  pen.lineWidth = width
  if (isGlowing(drawing)) {
    pen.shadowColor = colour
    pen.shadowBlur = width * 5 * zoom
    pen.stroke(path)
    pen.shadowBlur = width * 1.6 * zoom
  }
  pen.stroke(path)
  if (design.line === 'tube') {
    // The gas in a neon tube is nearly white.
    pen.shadowBlur = 0
    pen.globalAlpha *= 0.75
    pen.strokeStyle = WHITE
    pen.lineWidth = width * 0.32
    pen.stroke(path)
  }
  pen.restore()
}

// A shape of one colour that also glows when the lines do.
export function setGlow(drawing: Drawing, colour: string, blur: number) {
  const { pen, zoom, photo } = drawing
  if (isGlowing(drawing)) {
    pen.shadowColor = colour
    pen.shadowBlur = blur * zoom
  } else if (photo !== null) {
    pen.shadowColor = 'rgb(0 0 0 / 0.5)'
    pen.shadowBlur = 18 * zoom
  }
}

// Where the line is now, while it is still being drawn.
export function drawHead({ pen, zoom }: Drawing, spot: Spot | undefined, colour: string, share: number, large = HEAD) {
  if (spot === undefined || share === 0 || share === 1) {
    return
  }
  pen.save()
  pen.shadowColor = colour
  pen.shadowBlur = 1.8 * large * zoom
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(spot.x, spot.y, large, 0, Math.PI * 2)
  pen.fill()
  pen.shadowBlur = 0
  pen.fillStyle = readableOn(colour)
  pen.beginPath()
  pen.arc(spot.x, spot.y, large * 0.53, 0, Math.PI * 2)
  pen.fill()
  pen.restore()
}

// A dot after each kilometre, or after five on a long way.
function drawKilometres(drawing: Drawing, whole: Spot[], shown: number, width: number) {
  const { pen, card, colours } = drawing
  const step = card.kilometres > MOST_DOTS ? FEW_KM : 1
  pen.save()
  pen.fillStyle = readableOn(colours.route.slice(0, 7))
  for (let km = step; km < card.kilometres; km += step) {
    const at = Math.round(km / card.kilometres * (whole.length - 1))
    const spot = whole[at]
    if (spot !== undefined && at <= shown) {
      pen.beginPath()
      pen.arc(spot.x, spot.y, width * 0.3, 0, Math.PI * 2)
      pen.fill()
    }
  }
  pen.restore()
}

export function strokeRoute(drawing: Drawing, whole: Spot[], width: number, share: number) {
  const { colours, design, card } = drawing
  const line = partOfLine(whole, share)
  if (line.length < 2) {
    return
  }
  // Many small routes get small lamps and sparks.
  const large = Math.min(1.5, Math.max(0.5, width / 9))
  if (design.line === 'lamps') {
    // Coloured lamps on a thin wire.
    strokeLine(drawing, smoothPath(line), 4, withAlpha(colours.art, 0.55))
    drawLamps(drawing, line, large, Math.min(34, width * 4))
  } else {
    strokeLine(drawing, smoothPath(line), width, colours.route)
  }
  if (card.kilometres > 0 && (design.line === 'plain' || design.line === 'glow')) {
    drawKilometres(drawing, whole, line.length - 1, width)
  }
  if (design.line === 'sparkler') {
    drawSparkles(drawing, line, share, Math.min(1, large))
  }
  if (lampPlace(drawing) === 'route') {
    drawLamps(drawing, line)
  }
  drawHead(drawing, line[line.length - 1], colours.route, share, Math.min(HEAD, width * 2.4))
}

// The shape of my effort as one line. The map also has a light field under it.
export function effortWidget(drawing: Drawing, width: number, height: number, hasArea = false): Widget {
  const { card, pen, colours, moment } = drawing
  const colour = colours.route
  return {
    name: 'effort',
    width,
    height,
    draw: (x, y) => {
      const line = card.effort.map(point => ({ x: x + point.at * width, y: y + (1 - point.high) * height }))
      const shown = line.filter(spot => spot.x <= x + width * moment.share)
      const last = shown[shown.length - 1]
      if (last === undefined || shown.length < 2) {
        return
      }
      // Straight, because sets and stairs have corners.
      const path = new Path2D()
      shown.forEach(spot => path.lineTo(spot.x, spot.y))
      if (hasArea) {
        const low = y + height + 24
        const area = new Path2D(path)
        area.lineTo(last.x, low)
        area.lineTo(x, low)
        area.closePath()
        const shade = pen.createLinearGradient(0, y, 0, low)
        shade.addColorStop(0, withAlpha(colour, LIGHT_AREA))
        shade.addColorStop(1, withAlpha(colour, 0))
        pen.fillStyle = shade
        pen.fill(area)
      }
      strokeLine(drawing, path, EFFORT_PEN, colour)
      if (lampPlace(drawing) === 'effort') {
        drawLamps(drawing, shown)
      }
      drawHead(drawing, last, colour, moment.share)
    }
  }
}
