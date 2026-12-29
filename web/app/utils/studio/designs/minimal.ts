const LINE = 5
const DOT = 15
const STEPS = 160

// Much empty room, one thin line, and one dot where I was best.
export const minimalDesign: StudioDesign = {
  name: 'One line',
  style: 'minimal',
  look: { colour: '#1d2527', tone: 'light', effect: 'none' },
  drawings: ['curve', 'route', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    return { ...colours, title: colours.quiet, unit: colours.quiet, note: colours.text, accent: colours.text }
  },
  layOut: (drawing) => {
    const { size, look } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, {
      letters: { title: 42, amount: 190, note: 42, figures: 46, date: 32, place: 34, mark: 36 },
      fonts: { title: 'plain', amount: 'strong', note: 'plain', place: 'plain', mark: 'strong' },
      figures: 'row'
    })
    const top = stackDown(drawing, words, ['title', 'amount', 'note'], box, box.y)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, words, ['place', 'figures'], box, row.top)
    const free = { ...box, y: top.end, height: Math.max(120, foot.top - 50 * size.scale - top.end) }
    const widgets = [...top.widgets, ...row.widgets, ...foot.widgets]
    if (look.drawing === 'curve') {
      widgets.unshift(curveWidget(drawing, free))
    }
    if (look.drawing === 'route') {
      widgets.unshift(thinRoutes(drawing, free))
    }
    return { floor: { low: free.y + free.height, rise: 0 }, widgets }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = look.tone === 'dark' ? palette.dark : '#fdfdfc'
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  // Nothing moves but the line.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      pen.globalAlpha *= comeIn(moment, part.name)
    }
  }
}

// It goes from one edge of the picture to the other.
function curveWidget(drawing: Drawing, free: Box): PlacedWidget {
  const { pen, card, size, colours, moment, palette, look } = drawing
  const s = size.scale
  const levels = levelsOf(card, 12)
  const highs = levels.map(level => level.high)
  const best = levels[bestPart(levels)]
  const height = Math.min(free.height * 0.62, size.width * 0.42)
  const dot = look.tone === 'dark' ? palette.bright : palette.main
  return {
    name: 'art',
    x: 0,
    y: free.y + (free.height - height) * 0.6,
    width: size.width,
    height,
    draw: (x, y) => {
      const path = new Path2D()
      const spotAt = (at: number) => ({ x: x + at * size.width, y: y + (1 - curveAt(highs, at)) * height })
      for (let step = 0; step <= STEPS * moment.share; step++) {
        const spot = spotAt(step / STEPS)
        path.lineTo(spot.x, spot.y)
      }
      strokeLine(drawing, path, LINE * s, colours.text)
      if (best === undefined) {
        return
      }
      const at = (levels.indexOf(best) + 0.5) / levels.length
      const shown = appear(moment, at, at + 0.06)
      if (shown === 0) {
        return
      }
      const spot = spotAt(at)
      pen.fillStyle = dot
      pen.beginPath()
      pen.arc(spot.x, spot.y, DOT * s * springTo(shown), 0, Math.PI * 2)
      pen.fill()
      const name = fitText(pen, `${best.name}, ${best.value}`, 'plain', 34 * s, size.width * 0.6)
      const left = Math.min(x + size.width - size.side - name.width, Math.max(x + size.side, spot.x - name.width / 2))
      pen.globalAlpha *= shown
      drawText(pen, name, left, spot.y - 42 * s, colours.text)
    }
  }
}

function thinRoutes(drawing: Drawing, free: Box): PlacedWidget {
  const { pen, size, colours, moment } = drawing
  const { lines, box } = routeLines(drawing, { ...free, y: free.y + free.height * 0.06, height: free.height * 0.9 })
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      pen.save()
      pen.translate(x - box.x, y - box.y)
      for (const line of lines) {
        const shown = partOfLine(line, moment.share)
        if (shown.length > 1) {
          strokeLine(drawing, smoothPath(shown), LINE * size.scale * (lines.length === 1 ? 1.2 : 0.7), colours.text)
        }
      }
      pen.restore()
    }
  }
}
