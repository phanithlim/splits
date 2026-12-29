const CROOKED = -0.03
const TOOTH = 40
const EDGE = 44
const STRIPE = 46
const STRIPES_WIDE = 26
const MARK = 128
const WAVES = 5

// A letter from my run: the route is on the stamp, and the date is on the postmark.
export const stampDesign: StudioDesign = {
  name: 'Stamp',
  style: 'thing',
  look: { colour: '#dd3f78', tone: 'light', effect: 'none' },
  drawings: ['route', 'athlete', 'sports', 'medals', 'days'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: true,
  size: null,
  isPrinted: true,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => ({
    ...toneColours(palette, tone),
    ...(hasPhoto ? { art: WHITE, route: palette.bright, artText: WHITE, artQuiet: WHITE } : artOnMain(palette)),
    number: INK,
    unit: palette.deep,
    note: tone === 'dark' ? WHITE : INK
  }),
  layOut: (scene) => {
    const { size, choices } = scene
    // A letter is written already, only the way on the stamp is drawn.
    const drawing = whenDone(scene)
    const s = size.scale
    const safe = safeBox(drawing)
    const words = wordWidgets(drawing, {
      widest: safe.width - 60, letters: { title: 84, note: 60, figures: 62, place: 56 },
      fonts: { title: 'written', note: 'written', figures: 'written', place: 'written' }
    })
    const foot = stackUp(drawing, words, ['mark', 'place', 'figures', 'note', 'title'], safe, safe.y + safe.height)
    const high = foot.top - 100 * s - safe.y
    const wide = Math.min(safe.width * 0.84, high * 0.86)
    const card = { x: safe.x + (safe.width - wide) / 2, y: safe.y + 10, width: wide, height: high }
    const { amount } = wordWidgets(drawing, { widest: card.width - 2 * EDGE, letters: { amount: 150 } })
    const under = amount === undefined ? EDGE : amount.height + EDGE * 1.9
    const field = { x: card.x + EDGE, y: card.y + EDGE, width: card.width - 2 * EDGE, height: card.height - EDGE - under }
    const space = field.width * 0.1
    const inner = { x: field.x + space, y: field.y + space, width: field.width - 2 * space, height: field.height - 2 * space }
    const widgets: PlacedWidget[] = []
    const art = artWidget(scene, inner, { low: field.y + field.height - space, rise: 0 })
    if (art !== undefined) {
      widgets.push(onCard(art, card, CROOKED))
    }
    if (amount !== undefined) {
      widgets.push(onCard(placed(amount, field.x, card.y + card.height - EDGE * 0.9 - amount.height), card, CROOKED))
    }
    widgets.push(...foot.widgets)
    if (!choices.hidden.includes('date')) {
      const large = 2 * MARK * s
      widgets.push(postmark(drawing, card.x + card.width - large * 0.6, card.y + card.height - large * 0.8, s))
    }
    return { floor: { low: field.height, rise: 0 }, widgets, card }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, zoom, photo, choices } = drawing
    const isDark = look.tone === 'dark'
    let room = NO_ROOM
    pen.fillStyle = isDark ? palette.dark : mix(palette.pale, '#e9d9b8', 0.35)
    pen.fillRect(0, 0, size.width, size.height)
    drawAirmail(drawing)
    if (card === undefined) {
      return room
    }
    pen.save()
    stick(drawing, card)
    drawOnCard(drawing, card, CROOKED, () => {
      pen.save()
      pen.shadowColor = 'rgb(0 0 0 / 0.3)'
      pen.shadowBlur = 36 * zoom
      pen.shadowOffsetY = 12 * zoom
      pen.fillStyle = '#fffefb'
      pen.fill(stampPaper(card.width, card.height), 'evenodd')
      pen.restore()
      const field = { x: EDGE, y: EDGE, width: card.width - 2 * EDGE, height: floor.low }
      pen.save()
      pen.beginPath()
      pen.rect(field.x, field.y, field.width, field.height)
      pen.clip()
      if (photo === null) {
        pen.fillStyle = palette.main
        pen.fillRect(field.x, field.y, field.width, field.height)
        drawGuilloche(drawing, field)
      } else {
        room = drawPhoto(pen, photo, field, choices.photoX, choices.photoY)
      }
      pen.restore()
    })
    pen.restore()
    return room
  },
  // The stamp is stuck on, the letter is written, and the postmark comes down last.
  enter: (drawing, part, { card }) => {
    const { pen, moment } = drawing
    if (part.name === 'date') {
      const down = Math.min(1, Math.max(0, (moment.start - 0.82) / 0.1))
      pen.globalAlpha *= down
      turnAround(pen, middleOf(part), 0, 2.2 - 1.2 * down)
    } else if ((part.name === 'art' || part.name === 'amount') && card !== undefined) {
      stick(drawing, card)
    } else {
      writeOut(pen, part, comeIn(moment, part.name))
    }
  }
}

function stick({ pen, moment }: Drawing, card: Box) {
  const share = Math.min(1, moment.start / 0.28)
  // The postmark shakes the paper.
  const hit = Math.max(0, 1 - Math.abs(moment.start - 0.94) / 0.05) * 0.012
  pen.globalAlpha *= Math.min(1, share * 3)
  turnAround(pen, middleOf(card), (1 - share) * 0.35 + hit, 1.5 - 0.5 * springTo(share))
}

// White paper with half round holes at all sides.
function stampPaper(width: number, height: number): Path2D {
  const path = new Path2D()
  path.rect(0, 0, width, height)
  const across = Math.round(width / TOOTH)
  const down = Math.round(height / TOOTH)
  const r = TOOTH * 0.27
  const hole = (x: number, y: number, from: number) => {
    path.moveTo(x + Math.cos(from) * r, y + Math.sin(from) * r)
    path.arc(x, y, r, from, from + Math.PI)
    path.closePath()
  }
  for (let tooth = 0; tooth < across; tooth++) {
    const x = (tooth + 0.5) * width / across
    hole(x, 0, 0)
    hole(x, height, Math.PI)
  }
  for (let tooth = 0; tooth < down; tooth++) {
    const y = (tooth + 0.5) * height / down
    hole(0, y, -Math.PI / 2)
    hole(width, y, Math.PI / 2)
  }
  return path
}

// Fine waves like on money, so nobody can copy it.
function drawGuilloche({ pen, palette }: Drawing, field: Box) {
  pen.save()
  pen.strokeStyle = withAlpha(palette.onMain, 0.14)
  pen.lineWidth = 2
  for (let line = -4; line < 34; line++) {
    const path = new Path2D()
    for (let step = 0; step <= 40; step++) {
      const at = step / 40
      path.lineTo(field.x + at * field.width, field.y + line / 30 * field.height + Math.sin(at * Math.PI * 3 + line * 0.35) * 26)
    }
    pen.stroke(path)
  }
  pen.restore()
}

function drawAirmail({ pen, size, palette, look }: Drawing) {
  const colours = [palette.main, look.tone === 'dark' ? WHITE : palette.dark]
  pen.save()
  pen.beginPath()
  pen.rect(0, 0, size.width, size.height)
  pen.rect(STRIPES_WIDE, STRIPES_WIDE, size.width - 2 * STRIPES_WIDE, size.height - 2 * STRIPES_WIDE)
  pen.clip('evenodd')
  for (let stripe = 0; stripe * STRIPE < size.width + size.height; stripe++) {
    if (stripe % 2 === 0) {
      const x = stripe * STRIPE
      pen.fillStyle = String(colours[stripe / 2 % 2])
      pen.beginPath()
      pen.moveTo(x, 0)
      pen.lineTo(x + STRIPE, 0)
      pen.lineTo(x + STRIPE - size.height, size.height)
      pen.lineTo(x - size.height, size.height)
      pen.closePath()
      pen.fill()
    }
  }
  pen.restore()
}

function postmark({ pen, card }: Drawing, x: number, y: number, s: number): PlacedWidget {
  const r = MARK * s
  const words = card.when.split(' ')
  const year = String(words.pop())
  return {
    name: 'date',
    x,
    y,
    width: 2 * r,
    height: 2 * r,
    draw: (left, top) => {
      const middle = { x: left + r, y: top + r }
      pen.save()
      pen.strokeStyle = 'rgb(21 27 29 / 0.82)'
      pen.lineWidth = 6 * s
      for (const far of [r - 3, r * 0.76]) {
        pen.beginPath()
        pen.arc(middle.x, middle.y, far, 0, Math.PI * 2)
        pen.stroke()
      }
      // The waves go over the letter.
      for (let wave = 0; wave < WAVES; wave++) {
        const path = new Path2D()
        for (let step = 0; step <= 24; step++) {
          path.lineTo(middle.x + r + step * 9 * s, middle.y + (wave - (WAVES - 1) / 2) * 24 * s + Math.sin(step * 0.7) * 8 * s)
        }
        pen.stroke(path)
      }
      const day = fitText(pen, words.join(' '), 'strong', 34 * s, r * 1.36)
      const last = fitText(pen, year, 'hero', 54 * s, r * 1.3)
      drawText(pen, day, middle.x - day.width / 2, middle.y - 8 * s, INK)
      drawText(pen, last, middle.x - last.width / 2, middle.y + 44 * s, INK)
      pen.restore()
    }
  }
}
