const RAYS = 110
const RING_INSIDE = 0.62
const LOWEST_RAY = 0.08

// Fills the box with columns. A picture that ends at its edge has a foot under the names, because apps cover it.
export function columnsWidget({ card, pen, colours, moment, size, look }: Drawing, box: Box, foot = 0): PlacedWidget {
  const { parts } = card
  const column = box.width / parts.length
  const letters = Math.min(34 * size.scale, column * 0.5)
  const values = Math.min(48 * size.scale, column * 0.56)
  const base = foot + letters * 2.1
  const best = parts.findIndex(part => part.high === Math.max(...parts.map(other => other.high)))
  const plain = colours.art
  // The best one stands out.
  const strong = look.tone === 'dark' ? WHITE : INK
  const other = strong === WHITE ? INK : WHITE
  return {
    ...box,
    name: 'art',
    draw: (x, y) => {
      const texts = parts.map(part => fitText(pen, part.value, 'strong', values, box.height))
      const calm = 1 - appear(moment, 0.9, 1)
      const lowest = base + Math.max(...texts.map(text => text.width)) + values
      parts.forEach((part, index) => {
        const from = index / parts.length * 0.7
        const grown = appear(moment, from, from + 0.3)
        const isBest = index === best && parts.length > 2
        const marked = plain === strong ? other : strong
        const colour = isBest ? marked : mix(plain, readableOn(plain), index % 2 * 0.09)
        const full = part.value === '' ? base : lowest + part.high * Math.max(0, box.height - lowest)
        // They dance like music until all are there, and never over their real height.
        const dance = 0.045 * calm * (1 + Math.sin(moment.second * 8 + index * 1.7))
        const height = full * slowDown(grown) * (1 - dance)
        const left = x + index * column
        pen.fillStyle = colour
        // No thin line between two columns.
        pen.fillRect(left, y + box.height - height, column + 0.6, height)
        if (grown < 0.6) {
          return
        }
        const words = readableOn(isBest ? colour : plain)
        const value = texts[index]
        pen.save()
        pen.globalAlpha *= appear(moment, from + 0.18, from + 0.3)
        const name = fitText(pen, part.short, 'plain', letters, column - 8)
        drawText(pen, name, left + (column - name.width) / 2, y + box.height - foot - letters * 0.6, withAlpha(words, 0.8))
        if (value !== undefined) {
          pen.translate(left + column / 2 + values * 0.35, y + box.height - height + values * 0.55 + value.width)
          pen.rotate(-Math.PI / 2)
          drawText(pen, value, 0, 0, words)
        }
        pen.restore()
      })
    }
  }
}

// One line for each part, like on a receipt.
export function rowsWidget({ card, pen, colours, size }: Drawing, box: Box): PlacedWidget {
  const { parts } = card
  const row = Math.min(58 * size.scale, box.height / parts.length)
  const letters = Math.min(36 * size.scale, row * 0.72)
  const height = row * parts.length
  return {
    name: 'art',
    x: box.x,
    y: box.y + (box.height - height) / 2,
    width: box.width,
    height,
    draw: (x, y) => {
      parts.forEach((part, index) => {
        const value = fitText(pen, part.value, 'printed', letters, box.width * 0.5)
        const line = y + (index + 0.72) * row
        drawText(pen, fitText(pen, part.name, 'printed', letters, box.width - value.width - letters), x, line, colours.text)
        drawText(pen, value, x + box.width - value.width, line, colours.text)
      })
    }
  }
}

interface Ray {
  high: number
  kind: Kind
}

// Each day of the year is a ray, or my effort goes around once.
function raysOf({ year, effort }: StudioCard): Ray[] {
  if (year === null) {
    return Array.from({ length: RAYS }, (_, ray) => ({ high: LOWEST_RAY + highAt(effort, (ray + 0.5) / RAYS) * (1 - LOWEST_RAY), kind: 'run' }))
  }
  const days = year.months.flatMap(month => month.days)
  const longest = Math.max(1, ...days.map(day => day.seconds))
  return days.map((day) => {
    const [main] = day.parts
    return { high: Math.sqrt(day.seconds / longest), kind: main === undefined ? 'other' : main.kind }
  })
}

// How large the free place in the middle is.
export function insideRing(box: Box): number {
  return Math.min(box.width, box.height) * RING_INSIDE * 0.76
}

export function ringWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { card, pen, colours, moment, size } = drawing
  const wide = Math.min(box.width, box.height)
  const inside = wide / 2 * RING_INSIDE
  const rays = raysOf(card)
  const turn = Math.PI * 2 / rays.length
  const letters = 27 * size.scale
  return inMiddle(box, {
    name: 'art',
    width: wide,
    height: wide,
    draw: (x, y) => {
      const middle = { x: x + wide / 2, y: y + wide / 2 }
      const paths: Record<Kind, Path2D> = { run: new Path2D(), strength: new Path2D(), other: new Path2D() }
      const rests = new Path2D()
      const shown = moment.share * (rays.length + 8)
      rays.forEach((ray, index) => {
        const angle = (index + 0.5) * turn - Math.PI / 2
        const side = { x: Math.cos(angle), y: Math.sin(angle) }
        const grown = Math.min(1, Math.max(0, (shown - index) / 8))
        const start = { x: middle.x + side.x * inside, y: middle.y + side.y * inside }
        if (ray.high === 0 || grown === 0) {
          rests.moveTo(start.x + 2, start.y)
          rests.arc(start.x, start.y, 2, 0, Math.PI * 2)
          return
        }
        const far = inside + ray.high * (wide / 2 - inside - 6) * grown
        paths[ray.kind].moveTo(start.x, start.y)
        paths[ray.kind].lineTo(middle.x + side.x * far, middle.y + side.y * far)
      })
      pen.save()
      pen.globalAlpha *= 0.5
      pen.fillStyle = colours.artQuiet
      pen.fill(rests)
      pen.restore()
      pen.save()
      pen.lineCap = 'round'
      pen.lineWidth = Math.max(3, inside * turn * 0.62)
      for (const kind of ['other', 'strength', 'run'] as const) {
        pen.strokeStyle = colours.kinds[kind]
        pen.stroke(paths[kind])
      }
      if (moment.share < 1) {
        // The hand of the watch, where my effort is now.
        const angle = Math.max(0, shown - 8) / rays.length * Math.PI * 2 - Math.PI / 2
        const side = { x: Math.cos(angle), y: Math.sin(angle) }
        pen.strokeStyle = colours.art
        pen.lineWidth = 6
        pen.beginPath()
        pen.moveTo(middle.x + side.x * inside * 0.86, middle.y + side.y * inside * 0.86)
        pen.lineTo(middle.x + side.x * wide / 2, middle.y + side.y * wide / 2)
        pen.stroke()
      }
      pen.restore()
      drawMonthNames(drawing, middle, inside - letters * 1.25, letters)
    }
  })
}

function drawMonthNames({ card, pen, colours }: Drawing, middle: Spot, far: number, letters: number) {
  if (card.year === null || card.year.months.length < 3) {
    return
  }
  const { months } = card.year
  const all = months.reduce((sum, month) => sum + month.days.length, 0)
  let before = 0
  for (const month of months) {
    const angle = (before + month.days.length / 2) / all * Math.PI * 2
    before += month.days.length
    const name = fitText(pen, month.name.slice(0, 3), 'plain', letters, Infinity)
    pen.save()
    pen.translate(middle.x + Math.sin(angle) * far, middle.y - Math.cos(angle) * far)
    // The names of the lower half are not upside down.
    pen.rotate(Math.cos(angle) < -0.01 ? angle + Math.PI : angle)
    drawText(pen, name, -name.width / 2, letters * 0.35, colours.artQuiet)
    pen.restore()
  }
}
