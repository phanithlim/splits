const SQUARES = 8
const LARGEST_ROW = 96
const DAYS = 7
const STEPS = 4
const LARGEST_DAY = 58

// My training like the history of a program: a line of changes, or a year of green squares.
export const commitsDesign: StudioDesign = {
  name: 'Commits',
  style: 'developer',
  look: { colour: '#1e8a55', tone: 'light', effect: 'none' },
  drawings: ['squares', 'commits'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size, look, card } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, {
      letters: { title: 60, amount: 180, date: 32, figures: 50, note: 40, mark: 42 },
      fonts: { date: 'printed', note: 'printed' }
    })
    const top = stackDown(drawing, words, ['title', 'amount', 'note'], box, box.y)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, words, ['place', 'figures'], box, row.top)
    const free = { ...box, y: top.end + 20 * s, height: Math.max(160, foot.top - 60 * s - top.end - 20 * s) }
    const art = look.drawing === 'squares' && card.year !== null ? squaresWidget(drawing, card.year, free) : commitsWidget(drawing, free)
    return { floor: { low: free.y + free.height, rise: 0 }, widgets: [art, ...top.widgets, ...row.widgets, ...foot.widgets] }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = look.tone === 'dark' ? palette.dark : '#ffffff'
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      const share = slowDown(comeIn(moment, part.name))
      pen.globalAlpha *= share
      pen.translate((1 - share) * -40, 0)
    }
  }
}

// The newest is at the top. What was better than usual goes to its own branch, and has more squares.
function commitsWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, size, colours, moment, look } = drawing
  const s = size.scale
  const levels = [...levelsOf(card, 10)].reverse()
  const row = Math.min(LARGEST_ROW * s, box.height / levels.length)
  const letters = Math.min(38 * s, row * 0.56)
  const height = row * levels.length
  const best = bestPart(levels)
  const mean = levels.reduce((sum, level) => sum + level.high, 0) / levels.length
  const farthest = Math.max(0.01, ...levels.map(level => Math.abs(level.high - mean)))
  const branch = 58 * s
  const calm = look.tone === 'dark' ? withAlpha(WHITE, 0.35) : withAlpha(INK, 0.28)
  const square = Math.min(26 * s, row * 0.4)
  return {
    name: 'art',
    x: box.x,
    y: box.y + (box.height - height) / 2,
    width: box.width,
    height,
    draw: (x, y) => {
      const spots = levels.map((level, index) => ({ x: x + 16 * s + (level.high > mean + 0.001 ? branch : 0), y: y + (index + 0.5) * row }))
      const shownFrom = (index: number) => (levels.length - 1 - index) / levels.length * 0.85
      pen.save()
      pen.lineWidth = 6 * s
      pen.lineCap = 'round'
      spots.forEach((spot, index) => {
        // From the older one below up to this one.
        const older = spots[index + 1]
        const shown = appear(moment, shownFrom(index), shownFrom(index) + 0.1)
        if (older === undefined || shown === 0) {
          return
        }
        pen.strokeStyle = spot.x === older.x && spot.x === x + 16 * s ? calm : colours.accent
        const path = new Path2D()
        path.moveTo(older.x, older.y)
        path.bezierCurveTo(older.x, older.y - row * 0.6 * shown, spot.x, spot.y + row * 0.6, older.x + (spot.x - older.x) * shown, older.y + (spot.y - older.y) * shown)
        pen.stroke(path)
      })
      levels.forEach((level, index) => {
        const spot = spots[index]
        const shown = appear(moment, shownFrom(index) + 0.06, shownFrom(index) + 0.14)
        if (spot === undefined || shown === 0) {
          return
        }
        const isAbove = spot.x > x + 16 * s
        pen.fillStyle = look.tone === 'dark' ? INK : WHITE
        pen.strokeStyle = isAbove ? colours.accent : colours.quiet
        pen.beginPath()
        pen.arc(spot.x, spot.y, (index === best ? 15 : 11) * s * springTo(shown), 0, Math.PI * 2)
        pen.fill()
        pen.stroke()
        const strength = pen.globalAlpha
        pen.globalAlpha *= shown
        const line = spot.y + letters * 0.35
        const name = fitText(pen, level.name === '' ? `Part ${levels.length - index}` : level.name, 'printed', letters, box.width * 0.34)
        const left = x + 32 * s + branch + 34 * s
        drawText(pen, name, left, line, index === best ? colours.accent : colours.text)
        const value = fitText(pen, level.value, 'printed', letters, box.width * 0.24)
        const squares = x + box.width - SQUARES * square * 1.18
        drawText(pen, value, squares - 34 * s - value.width, line, colours.quiet)
        // Filled from the middle: to the right is more than usual, to the left is less.
        const isRest = level.value === '' && level.name !== ''
        const count = isRest ? 0 : Math.round(Math.abs(level.high - mean) / farthest * SQUARES / 2)
        for (let step = 0; step < SQUARES; step++) {
          const fromMiddle = step < SQUARES / 2 ? SQUARES / 2 - step : step - SQUARES / 2 + 1
          const isFilled = fromMiddle <= count && (step >= SQUARES / 2) === (level.high >= mean)
          pen.fillStyle = isFilled ? (level.high >= mean ? colours.accent : colours.quiet) : withAlpha(calm.slice(0, 7), 0.14)
          pen.fillRect(squares + step * square * 1.18, spot.y - square / 2, square, square)
        }
        pen.globalAlpha = strength
      })
      pen.restore()
    }
  }
}

// Each square is a day and each column a week. More time gives a stronger colour.
function squaresWidget(drawing: Drawing, year: YearArt, box: Box): PlacedWidget {
  const { pen, colours, moment, size, look, palette } = drawing
  const days = year.months.flatMap(month => month.days.map((day, index) => ({ ...day, month: index === 0 ? month.name.slice(0, 3) : '' })))
  const [first] = year.months
  // Monday is at the top.
  const before = first === undefined ? 0 : (new Date(`${first.month}-01T00:00:00Z`).getUTCDay() + 6) % 7
  const weeks = Math.ceil((days.length + before) / DAYS)
  const letters = 30 * size.scale
  // One long band is thin on a high picture, so the year goes on under itself.
  let bands = 1
  const cellOf = (count: number) => Math.min(LARGEST_DAY * size.scale, box.width / Math.ceil(weeks / count), (box.height / count - letters * 2.2) / DAYS)
  while (cellOf(bands + 1) > cellOf(bands)) {
    bands++
  }
  const cell = cellOf(bands)
  const columns = Math.ceil(weeks / bands)
  const band = cell * DAYS + letters * 2.2
  const longest = Math.max(1, ...days.map(day => day.seconds))
  const empty = look.tone === 'dark' ? mix(palette.dark, WHITE, 0.1) : '#e8ecea'
  const strong = look.tone === 'dark' ? palette.bright : palette.deep
  return inMiddle(box, {
    name: 'art',
    width: columns * cell,
    height: band * bands - letters * 0.6,
    draw: (x, y) => {
      const shown = moment.share * (days.length + 12)
      days.forEach((day, index) => {
        const week = Math.floor((index + before) / DAYS)
        const left = x + week % columns * cell
        const top = y + Math.floor(week / columns) * band + letters * 1.5
        if (day.month !== '') {
          drawText(pen, fitText(pen, day.month, 'plain', letters, Infinity), left, top - letters * 0.45, colours.quiet)
        }
        const grown = Math.min(1, Math.max(0, (shown - index) / 12))
        const level = day.seconds === 0 ? 0 : Math.ceil(Math.sqrt(day.seconds / longest) * STEPS) / STEPS
        pen.fillStyle = grown === 0 || level === 0 ? empty : mix(empty, strong, level)
        const large = cell * 0.84 * (level === 0 || grown === 0 ? 1 : springTo(grown))
        const spot = { x: left + cell * 0.42, y: top + ((index + before) % DAYS + 0.42) * cell }
        pen.beginPath()
        pen.roundRect(spot.x - large / 2, spot.y - large / 2, large, large, cell * 0.16)
        pen.fill()
      })
    }
  })
}
