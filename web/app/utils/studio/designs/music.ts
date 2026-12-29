const BARS = 58
const SPINS_PER_SECOND = 0.42
const GROOVES = 9
const DISC = { large: 0.47, out: 0.3 }

// My run as a song: its route is the cover, and its effort is the sound.
export const musicDesign: StudioDesign = {
  name: 'Music',
  style: 'thing',
  look: { colour: '#1e8a55', tone: 'dark', effect: 'none' },
  drawings: ['route', 'athlete', 'days', 'medals', 'sports'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: true,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => ({
    ...toneColours(palette, tone),
    ...(hasPhoto ? { art: WHITE, route: palette.bright, artText: WHITE, artQuiet: WHITE } : artOnMain(palette)),
    note: tone === 'dark' ? WHITE : INK
  }),
  layOut: (drawing) => {
    const { size, choices } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { widest: box.width, letters: { title: 80, amount: 190, figures: 58 } })
    const { amount } = wordWidgets(drawing, { widest: box.width * 0.6, letters: { amount: 190 } })
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, { ...words, amount }, ['place', 'figures', 'amount'], box, row.top)
    const widgets = [...row.widgets, ...foot.widgets]
    let { top } = foot
    if (!choices.hidden.includes('effort')) {
      const wave = waveWidget(drawing, box.width, 150 * s)
      top -= wave.height + 46 * s
      widgets.push(placed(wave, box.x, top))
    }
    const head = stackUp(drawing, words, ['note', 'title'], box, top - 34 * s)
    widgets.push(...head.widgets)
    const free = head.top - 50 * s - box.y
    const large = Math.min(free, box.width / (1 + DISC.out))
    const cover = { x: box.x + (box.width - large * (1 + DISC.out)) / 2, y: box.y + (free - large) / 2, width: large, height: large }
    const space = large * 0.12
    const inner = { x: cover.x + space, y: cover.y + space, width: large - 2 * space, height: large - 2 * space }
    const art = artWidget(drawing, inner, { low: cover.y + large - space, rise: 0 })
    if (art !== undefined) {
      widgets.unshift(art)
    }
    if (amount !== undefined) {
      const line = foot.widgets.find(widget => widget.name === 'amount')
      const { draw } = amount
      if (line !== undefined) {
        // The buttons belong to the number, so they move with it.
        line.draw = (x, y) => {
          draw(x, y)
          drawButtons(drawing, x + box.width - 150 * s, y + line.height / 2, s)
        }
      }
    }
    return { floor: { low: cover.y + large, rise: 0 }, widgets, card: cover }
  },
  drawBackground: (drawing, { card }) => {
    const { pen, size, palette, look, photo, choices, zoom } = drawing
    const isDark = look.tone === 'dark'
    const sky = pen.createLinearGradient(0, 0, 0, size.height)
    sky.addColorStop(0, isDark ? mix(palette.dark, palette.main, 0.42) : mix(palette.pale, palette.main, 0.3))
    sky.addColorStop(0.75, isDark ? palette.dark : palette.pale)
    pen.fillStyle = sky
    pen.fillRect(0, 0, size.width, size.height)
    if (card === undefined) {
      return NO_ROOM
    }
    drawDisc(drawing, card)
    pen.save()
    pen.shadowColor = 'rgb(0 0 0 / 0.4)'
    pen.shadowBlur = 60 * zoom
    pen.shadowOffsetY = 18 * zoom
    pen.fillStyle = palette.main
    pen.beginPath()
    pen.roundRect(card.x, card.y, card.width, card.height, 26)
    pen.fill()
    pen.restore()
    pen.save()
    pen.beginPath()
    pen.roundRect(card.x, card.y, card.width, card.height, 26)
    pen.clip()
    let room = NO_ROOM
    if (photo === null) {
      const light = pen.createLinearGradient(card.x, card.y, card.x + card.width, card.y + card.height)
      light.addColorStop(0, mix(palette.main, WHITE, 0.12))
      light.addColorStop(1, mix(palette.main, '#000000', 0.2))
      pen.fillStyle = light
      pen.fillRect(card.x, card.y, card.width, card.height)
    } else {
      room = drawPhoto(pen, photo, card, choices.photoX, choices.photoY)
    }
    pen.restore()
    return room
  },
  // The words pass by like the name of a song, until they are at their place.
  enter: ({ pen, moment, size }, part) => {
    const share = slowDown(comeIn(moment, part.name))
    if (part.name !== 'art' && part.name !== 'effort' && share < 1) {
      pen.globalAlpha *= Math.min(1, share * 2)
      pen.translate((1 - share) * size.width * 0.6, 0)
    }
  }
}

// It comes out of the cover first, and then it turns.
function drawDisc({ pen, moment, palette }: Drawing, cover: Box) {
  const r = cover.width * DISC.large
  const out = slowDown(Math.min(1, moment.start * 2))
  const x = cover.x + cover.width - r + (DISC.out * cover.width) * out
  const y = cover.y + cover.height / 2
  pen.save()
  pen.translate(x, y)
  pen.rotate((moment.second - FINISHED.second) * SPINS_PER_SECOND * Math.PI * 2)
  pen.fillStyle = '#101214'
  pen.beginPath()
  pen.arc(0, 0, r, 0, Math.PI * 2)
  pen.fill()
  pen.strokeStyle = 'rgb(255 255 255 / 0.09)'
  pen.lineWidth = 2
  for (let groove = 0; groove < GROOVES; groove++) {
    pen.beginPath()
    pen.arc(0, 0, r * (0.46 + groove * 0.056), 0, Math.PI * 2)
    pen.stroke()
  }
  // The light on it, so the turning can be seen.
  pen.fillStyle = 'rgb(255 255 255 / 0.1)'
  for (const side of [0.35, 0.35 + Math.PI]) {
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.arc(0, 0, r * 0.97, side, side + 0.42)
    pen.closePath()
    pen.fill()
  }
  pen.fillStyle = palette.bright
  pen.beginPath()
  pen.arc(0, 0, r * 0.36, 0, Math.PI * 2)
  pen.fill()
  pen.fillStyle = '#101214'
  pen.beginPath()
  pen.arc(0, 0, r * 0.05, 0, Math.PI * 2)
  pen.fill()
  pen.restore()
}

// My effort as the sound of the song, with the time that has passed.
function waveWidget({ pen, card, colours, moment }: Drawing, width: number, height: number): Widget {
  const letters = height * 0.22
  const high = height - letters * 1.7
  const step = width / BARS
  return {
    name: 'effort',
    width,
    height,
    draw: (x, y) => {
      const played = new Path2D()
      const rest = new Path2D()
      for (let bar = 0; bar < BARS; bar++) {
        const at = (bar + 0.5) / BARS
        const isPlayed = at <= moment.share
        // The bar that plays now is the loudest.
        const now = moment.share < 1 ? Math.max(0, 1 - Math.abs(at - moment.share) * 14) * Math.abs(Math.sin(moment.second * 11)) * 0.35 : 0
        const long = Math.min(1, 0.14 + highAt(card.effort, at) * 0.62 + chance(bar + 77) * 0.24 + now) * high
        const path = isPlayed ? played : rest
        path.roundRect(x + bar * step, y + (high - long) / 2, step * 0.56, long, step * 0.28)
      }
      pen.fillStyle = colours.quiet
      pen.save()
      pen.globalAlpha *= 0.45
      pen.fill(rest)
      pen.restore()
      pen.fillStyle = colours.accent
      pen.fill(played)
      const passed = fitText(pen, formatClock(Math.round(card.duration * moment.share)), 'plain', letters, width / 2)
      const whole = fitText(pen, formatClock(card.duration), 'plain', letters, width / 2)
      drawText(pen, passed, x, y + height, colours.quiet)
      drawText(pen, whole, x + width - whole.width, y + height, colours.quiet)
    }
  }
}

// Back, pause and next.
function drawButtons({ pen, colours, moment }: Drawing, x: number, y: number, s: number) {
  pen.save()
  pen.translate(x, y)
  pen.scale(s, s)
  pen.fillStyle = colours.text
  for (const side of [-1, 1]) {
    pen.beginPath()
    pen.moveTo(side * 92, -22)
    pen.lineTo(side * 126, 0)
    pen.lineTo(side * 92, 22)
    pen.closePath()
    pen.fill()
    pen.beginPath()
    pen.roundRect(side * 130 - 4, -22, 8, 44, 3)
    pen.fill()
  }
  pen.beginPath()
  pen.arc(0, 0, 58, 0, Math.PI * 2)
  pen.fill()
  pen.fillStyle = readableOn(colours.text)
  pen.beginPath()
  if (moment.share < 1) {
    pen.roundRect(-18, -22, 12, 44, 3)
    pen.roundRect(6, -22, 12, 44, 3)
  } else {
    pen.moveTo(-14, -24)
    pen.lineTo(26, 0)
    pen.lineTo(-14, 24)
    pen.closePath()
  }
  pen.fill()
  pen.restore()
}
