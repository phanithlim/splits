const IN_ROW = 10
const MOST_ROWS = 42
const LARGEST_CELL = 128
const SMALLEST_DOT = 0.34

interface DotPlan {
  count: number
  columns: number
  // From 0 to 1, for the size of a dot.
  highs: number[]
  best: (dot: number) => boolean
  // What one dot is.
  caption: string
  // At the end of a row, when a row is a kilometre.
  rows: StudioPart[]
}

// My whole way, counted out in dots.
export const dotsDesign: StudioDesign = {
  name: 'Dots',
  style: 'graph',
  look: { colour: '#2a6fc9', tone: 'light', effect: 'none' },
  drawings: ['dots'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => ({ ...toneColours(palette, tone), title: tone === 'dark' ? WHITE : INK }),
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { title: 50, amount: 170, figures: 50, date: 32, mark: 40, note: 42 }, figures: 'row' })
    const top = stackDown(drawing, words, ['title', 'amount', 'note'], box, box.y)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, words, ['place', 'figures'], box, row.top)
    const free = { ...box, y: top.end + 10 * size.scale, height: Math.max(160, foot.top - 60 * size.scale - top.end - 10 * size.scale) }
    return { floor: { low: free.y + free.height, rise: 0 }, widgets: [dotsWidget(drawing, free), ...top.widgets, ...row.widgets, ...foot.widgets] }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = look.tone === 'dark' ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      riseUp(pen, part, slowDown(comeIn(moment, part.name)))
    }
  }
}

// Only one activity is short enough to count its metres.
function dotStep(kilometres: number, isOne: boolean): { km: number, text: string } {
  if (kilometres > 1200) {
    return { km: 10, text: '10 km' }
  }
  if (isOne && kilometres <= MOST_ROWS) {
    return { km: 0.1, text: '100 m' }
  }
  return { km: 1, text: '1 km' }
}

// When I know each kilometre, it is a row of ten dots. Else all the dots are one field.
function dotPlan(card: StudioCard, box: Box): DotPlan {
  const { parts } = card
  const distance = card.amounts.find(amount => amount.unit === 'km')
  const rows = Math.ceil(card.kilometres - 0.05)
  if (parts.length > 0 && parts.length === rows && rows <= MOST_ROWS) {
    const count = Math.round(card.kilometres * IN_ROW)
    const best = bestPart(parts)
    return {
      count,
      columns: IN_ROW,
      highs: Array.from({ length: count }, (_, dot) => {
        const part = parts[Math.floor(dot / IN_ROW)]
        return part === undefined ? 1 : part.high
      }),
      best: dot => Math.floor(dot / IN_ROW) === best,
      caption: 'A dot is 100 m. Larger is faster.',
      rows: parts
    }
  }
  // Only one activity has kilometres of its own. A year or a month has them as an amount.
  const isOne = card.kilometres > 0
  const step = dotStep(distance === undefined ? 0 : distance.number, isOne)
  const minutes = card.duration / 60
  const isLong = minutes > 600
  const amount = distance === undefined ? minutes / (isLong ? 60 : 1) : distance.number / step.km
  const count = Math.max(1, Math.round(amount))
  const caption = distance === undefined ? `A dot is ${isLong ? 'an hour' : 'a minute'}.` : `A dot is ${step.text}.`
  // The dots follow each other in time, so the best month is one block of them.
  const all = parts.reduce((sum, part) => sum + part.high, 0)
  const best = bestPart(parts)
  const before = parts.slice(0, Math.max(0, best)).reduce((sum, part) => sum + part.high, 0)
  // The parts of one activity are how fast it was, and not how much.
  const own = isOne ? undefined : parts[best]
  return {
    count,
    columns: Math.max(4, Math.round(Math.sqrt(count * box.width / box.height))),
    highs: [],
    best: dot => own === undefined || (dot >= before / all * count && dot < (before + own.high) / all * count),
    caption: own === undefined ? caption : `${caption} In colour: ${own.name}.`,
    rows: []
  }
}

function dotsWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, size, colours, moment, look, palette } = drawing
  const s = size.scale
  const plan = dotPlan(card, box)
  const letters = 30 * s
  const aside = plan.rows.length === 0 ? 0 : 130 * s
  const rows = Math.ceil(plan.count / plan.columns)
  const high = (box.height - letters * 2) / rows
  const wide = (box.width - aside) / plan.columns
  const cell = Math.min(wide, high, LARGEST_CELL * s)
  // A row of ten can be wider than it is high, and still is one line.
  const across = plan.columns === IN_ROW ? Math.min(wide, cell * 1.5) : cell
  const height = rows * cell + letters * 2
  const colour = look.tone === 'dark' ? palette.bright : palette.main
  const calm = look.tone === 'dark' ? withAlpha(WHITE, 0.5) : withAlpha(INK, 0.32)
  return {
    name: 'art',
    x: box.x,
    y: box.y + (box.height - height) / 2,
    width: box.width,
    height,
    draw: (x, y) => {
      const shown = moment.share * (plan.count + 6)
      const paths = [new Path2D(), new Path2D()] as const
      for (let dot = 0; dot < plan.count; dot++) {
        const grown = Math.min(1, Math.max(0, (shown - dot) / 6))
        if (grown === 0) {
          break
        }
        const level = plan.highs[dot]
        const share = level === undefined ? 0.8 : SMALLEST_DOT + (0.96 - SMALLEST_DOT) * level
        const r = cell / 2 * share * springTo(grown)
        const middle = { x: x + (dot % plan.columns + 0.5) * across, y: y + (Math.floor(dot / plan.columns) + 0.5) * cell }
        const path = plan.best(dot) ? paths[0] : paths[1]
        path.moveTo(middle.x + r, middle.y)
        path.arc(middle.x, middle.y, r, 0, Math.PI * 2)
      }
      pen.fillStyle = calm
      pen.fill(paths[1])
      pen.fillStyle = colour
      pen.fill(paths[0])
      const strength = pen.globalAlpha
      plan.rows.forEach((part, row) => {
        const text = fitText(pen, part.value, 'strong', Math.min(34 * s, cell * 0.72), aside)
        pen.globalAlpha = strength * appear(moment, (row + 0.8) / rows * 0.94, (row + 1) / rows * 0.94 + 0.06)
        drawText(pen, text, x + box.width - text.width, y + (row + 0.5) * cell + text.size * 0.35, plan.best(row * IN_ROW) ? colours.accent : colours.quiet)
      })
      pen.globalAlpha = strength * comeIn(moment, 'date')
      drawText(pen, fitText(pen, plan.caption, 'plain', letters, box.width), x, y + height, colours.quiet)
      pen.globalAlpha = strength
    }
  }
}
