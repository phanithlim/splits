const OUTLINE = 9
const RAYS = 22
const DOT_GAP = 34
const POINTS = 15
const BUBBLE = { side: 44, top: 30, tail: 70 }

// One loud page of a comic book.
export const comicDesign: StudioDesign = {
  name: 'Comic',
  style: 'thing',
  look: { colour: '#2a6fc9', tone: 'dark', effect: 'none' },
  drawings: ['athlete', 'route'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const onPage = tone === 'dark' ? palette.onMain : INK
    // The words are on white paper, only the last line is on the page itself.
    return {
      ...lightColours(palette), note: INK, unit: INK, quiet: '#454f51', accent: onPage, flake: onPage,
      art: tone === 'dark' ? WHITE : palette.main, route: tone === 'dark' ? WHITE : palette.main
    }
  },
  layOut: (drawing) => {
    const { size, look, colours, card } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { widest: box.width * 0.72, letters: { title: 78, note: 52, figures: 58, place: 44, date: 38 } })
    const figures = wordWidgets(drawing, { widest: box.width - 80 * s, letters: { figures: 58 } }).figures
    const widgets: PlacedWidget[] = []

    // At the bottom: the date, and the figures in a white box.
    const onPage = { ...drawing, colours: { ...colours, quiet: colours.accent } }
    const last = dateRow(drawing, { mark: words.mark, date: wordWidgets(onPage, { letters: { date: 38 } }).date }, box, box.y + box.height)
    let low = last.top
    for (const widget of [words.place, figures]) {
      if (widget !== undefined) {
        low -= widget.height + 34 * s
        widgets.push(onPaper(drawing, placed(widget, box.x + 34 * s, low), 34 * s, 28 * s))
        low -= 50 * s
      }
    }
    // At the top: what I say.
    let top = box.y
    const said = stackDown(drawing, words, ['title', 'note'], { ...box, x: box.x + BUBBLE.side }, box.y + BUBBLE.top)
    for (const widget of said.widgets) {
      widgets.push(widget.name === 'title' ? inBubble(drawing, widget, s) : onPaper(drawing, widget, 26 * s, 20 * s))
      top = widget.y + widget.height + BUBBLE.top + BUBBLE.tail * s
    }
    const free = { x: box.x, y: top, width: box.width, height: low - top }
    // Only the feet are behind the number.
    const { amount } = wordWidgets(drawing, { widest: box.width * 0.42, letters: { amount: 190 }, amount: 'above' })
    const floor = { low: low - (amount === undefined ? 40 : amount.height + 50) * s, rise: 0 }
    const art = artWidget(drawing, { ...free, x: free.x - 10, width: free.width * 0.78, height: floor.low - free.y }, floor)
    // The burst covers my feet, and the white box covers the burst.
    if (amount !== undefined) {
      const x = box.x + box.width - amount.width - 100 * s
      widgets.unshift(inBurst(drawing, placed(amount, x, floor.low - amount.height * 0.42)))
    }
    if (art !== undefined) {
      widgets.unshift(withOutline(drawing, art, look.drawing === 'athlete' ? card.sport : ''))
    }
    return { floor, widgets: [...widgets, ...last.widgets], card: free }
  },
  drawBackground: ({ pen, size, palette, look, moment }, { card }) => {
    const isDark = look.tone === 'dark'
    const page = isDark ? palette.main : '#fff3c4'
    pen.fillStyle = page
    pen.fillRect(0, 0, size.width, size.height)
    const middle = card === undefined ? { x: size.width / 2, y: size.height / 2 } : middleOf(card)
    pen.save()
    pen.translate(middle.x, middle.y)
    pen.rotate((moment.second - FINISHED.second) * 0.12)
    pen.fillStyle = mix(page, WHITE, isDark ? 0.16 : 0.5)
    const far = size.height
    const rays = new Path2D()
    for (let ray = 0; ray < RAYS; ray++) {
      const angle = ray / RAYS * Math.PI * 2
      const wide = Math.PI / RAYS / 2
      rays.moveTo(0, 0)
      rays.lineTo(Math.cos(angle - wide) * far, Math.sin(angle - wide) * far)
      rays.lineTo(Math.cos(angle + wide) * far, Math.sin(angle + wide) * far)
      rays.closePath()
    }
    pen.fill(rays)
    pen.restore()
    // Printed dots, larger at the lower corner.
    const dots = new Path2D()
    for (let row = 0; row * DOT_GAP * 0.86 < size.height; row++) {
      for (let x = row % 2 * DOT_GAP / 2; x < size.width; x += DOT_GAP) {
        const y = row * DOT_GAP * 0.86
        const r = DOT_GAP * 0.52 * ((x / size.width) * 0.35 + (y / size.height) * 0.75 - 0.32)
        if (r > 1) {
          dots.moveTo(x + r, y)
          dots.arc(x, y, r, 0, Math.PI * 2)
        }
      }
    }
    pen.fillStyle = isDark ? mix(palette.main, '#000000', 0.22) : withAlpha(palette.main, 0.3)
    pen.fill(dots)
    return NO_ROOM
  },
  // Pow! Each part jumps out of the page.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name === 'amount') {
      // It shakes as long as I run.
      const shake = (1 - appear(moment, 0.94, 1)) * 0.02
      turnAround(pen, middleOf(part), Math.sin(moment.second * 26) * shake, springTo(share))
    } else if (part.name !== 'art') {
      turnAround(pen, middleOf(part), (1 - share) * 0.5, springTo(share))
    }
  }
}

function drawInk({ pen }: Drawing, path: Path2D, fill: string) {
  pen.save()
  pen.fillStyle = INK
  pen.translate(9, 11)
  pen.fill(path)
  pen.translate(-9, -11)
  pen.fillStyle = fill
  pen.fill(path)
  pen.strokeStyle = INK
  pen.lineJoin = 'round'
  pen.lineWidth = OUTLINE
  pen.stroke(path)
  pen.restore()
}

function withBehind(widget: PlacedWidget, drawBehind: (x: number, y: number) => void): PlacedWidget {
  return {
    ...widget,
    draw: (x, y) => {
      drawBehind(x, y)
      widget.draw(x, y)
    }
  }
}

function onPaper(drawing: Drawing, widget: PlacedWidget, side: number, top: number): PlacedWidget {
  return withBehind(widget, (x, y) => {
    const paper = new Path2D()
    paper.rect(x - side, y - top, widget.width + 2 * side, widget.height + 2 * top)
    drawInk(drawing, paper, WHITE)
  })
}

function inBubble(drawing: Drawing, widget: PlacedWidget, s: number): PlacedWidget {
  return withBehind(widget, (x, y) => {
    const box = { x: x - BUBBLE.side, y: y - BUBBLE.top, width: widget.width + 2 * BUBBLE.side, height: widget.height + 2 * BUBBLE.top }
    const low = box.y + box.height
    const r = box.height / 2
    const path = new Path2D()
    path.moveTo(box.x + r, box.y)
    path.lineTo(box.x + box.width - r, box.y)
    path.arc(box.x + box.width - r, box.y + r, r, -Math.PI / 2, Math.PI / 2)
    // The tail shows who speaks.
    path.lineTo(box.x + box.width * 0.62, low)
    path.lineTo(box.x + box.width * 0.62 + 30 * s, low + BUBBLE.tail * s)
    path.lineTo(box.x + box.width * 0.44, low)
    path.lineTo(box.x + r, low)
    path.arc(box.x + r, box.y + r, r, Math.PI / 2, Math.PI * 1.5)
    path.closePath()
    drawInk(drawing, path, WHITE)
  })
}

function inBurst(drawing: Drawing, widget: PlacedWidget): PlacedWidget {
  return withBehind(widget, (x, y) => {
    const middle = { x: x + widget.width / 2, y: y + widget.height / 2 }
    const inner = { x: widget.width * 0.66 + 30, y: widget.height * 0.78 + 34 }
    const path = new Path2D()
    for (let point = 0; point < POINTS * 2; point++) {
      const angle = point / POINTS * Math.PI - Math.PI / 2
      const far = point % 2 === 0 ? 1.26 + chance(point + 8) * 0.2 : 1
      path.lineTo(middle.x + Math.cos(angle) * inner.x * far, middle.y + Math.sin(angle) * inner.y * far)
    }
    path.closePath()
    drawInk(drawing, path, LAMP)
  })
}

// The athlete with a thick line around, and lines of speed behind.
function withOutline(drawing: Drawing, art: PlacedWidget, sport: string): PlacedWidget {
  const { pen, moment, palette } = drawing
  return {
    ...art,
    draw: (x, y) => {
      if (sport === '') {
        const { lines, width, box } = routeLines(drawing, { x, y, width: art.width, height: art.height })
        pen.save()
        pen.translate(x - box.x, y - box.y)
        lines.forEach(line => strokeLine(drawing, smoothPath(partOfLine(line, moment.share)), width + 2.4 * OUTLINE, INK))
        pen.restore()
        art.draw(x, y)
        return
      }
      const { height } = art
      const speed = moment.share < 1 ? Math.floor(moment.second * 14) : 0
      pen.save()
      pen.strokeStyle = palette.onMain === WHITE ? WHITE : INK
      pen.lineCap = 'round'
      for (let line = 0; line < 7; line++) {
        const seed = line + speed * 7
        const right = x + height * (0.02 + chance(line + 5) * 0.14)
        pen.lineWidth = 7 + chance(line + 9) * 8
        pen.beginPath()
        pen.moveTo(right, y + height * (0.2 + line * 0.105))
        pen.lineTo(right - height * (0.16 + chance(seed + 3) * 0.24), y + height * (0.2 + line * 0.105))
        pen.stroke()
      }
      pen.restore()
      drawAthlete(drawing, sport, x + 10, y + height + 12, height, OUTLINE * 0.9, INK)
      drawAthlete(drawing, sport, x, y + height, height, OUTLINE, INK)
      drawAthlete(drawing, sport, x, y + height, height)
    }
  }
}
