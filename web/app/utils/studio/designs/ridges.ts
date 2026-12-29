const STEPS = 72
// Flat at both sides, so each line begins and ends in silence.
const SILENCE = 0.2
const OVERLAP = 2.7
const LINE = 4
// So many points of effort make a real shape out of one kilometre.
const LEAST_POINTS = 6
const BELL = 0.16

interface Ridge {
  part: StudioPart
  // From 0 to 1, at each step.
  highs: number[]
}

// One line for each kilometre or month, close behind each other like mountains.
export const ridgesDesign: StudioDesign = {
  name: 'Ridges',
  style: 'graph',
  look: { colour: '#f5a623', tone: 'dark', effect: 'none' },
  drawings: ['ridges'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { title: 56, amount: 200, note: 48 } })
    const row = dateRow(drawing, words, box, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, row.top)
    const top = stackDown(drawing, words, ['note'], box, box.y)
    const free = { ...box, y: top.end, height: Math.max(200, text.top - 70 * size.scale - top.end) }
    return { floor: { low: free.y + free.height, rise: 0 }, widgets: [ridgesWidget(drawing, free), ...top.widgets, ...row.widgets, ...text.widgets] }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = backOf(palette, look.tone)
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      writeOut(pen, part, slowDown(comeIn(moment, part.name)))
    }
  }
}

function backOf(palette: Palette, tone: StudioTone): string {
  return tone === 'dark' ? mix(palette.dark, '#000000', 0.45) : palette.pale
}

// The days of a month, my effort within a kilometre, or one hill when only its height is known.
function ridgesOf({ year, parts, effort, kilometres, ...card }: StudioCard): Ridge[] {
  if (year !== null && year.months.length === parts.length) {
    const longest = Math.max(1, ...year.months.flatMap(month => month.days.map(day => day.seconds)))
    return parts.map((part, index) => {
      const month = year.months[index]
      const days = month === undefined ? [] : month.days.map(day => day.seconds / longest)
      return { part, highs: Array.from({ length: STEPS }, (_, step) => curveAt(days, step / (STEPS - 1))) }
    })
  }
  const levels = levelsOf({ year, parts, effort, kilometres, ...card }, 10)
  // The last kilometre is mostly a short one.
  const long = kilometres > 0 ? Math.max(1, Math.round(kilometres / levels.length)) / kilometres : 1 / levels.length
  const hasShape = parts.length > 1 && kilometres > 0 && effort.length >= parts.length * LEAST_POINTS
  return levels.map((part, index) => ({
    part,
    highs: Array.from({ length: STEPS }, (_, step) => {
      const at = step / (STEPS - 1)
      if (hasShape) {
        return highAt(effort, Math.min(1, (index + at) * long))
      }
      return part.high * Math.exp(-((at - 0.5) ** 2) / (2 * BELL * BELL))
    })
  }))
}

function ridgesWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, size, colours, moment, palette, look } = drawing
  const s = size.scale
  const ridges = ridgesOf(card)
  const best = bestPart(ridges.map(ridge => ridge.part))
  // The first mountain needs its height above its own row.
  const row = box.height / (ridges.length + OVERLAP - 1)
  const letters = Math.min(32 * s, row * 0.62)
  const back = backOf(palette, look.tone)
  const strong = look.tone === 'dark' ? palette.bright : palette.deep
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      ridges.forEach(({ part, highs }, index) => {
        const from = index / ridges.length * 0.6
        const drawn = appear(moment, from, from + 0.4)
        if (drawn === 0) {
          return
        }
        const low = y + (index + OVERLAP) * row - 2
        const line = new Path2D()
        const steps = Math.ceil(STEPS * drawn)
        for (let step = 0; step < steps; step++) {
          const at = step / (STEPS - 1)
          // Soft at both ends of the silence.
          const near = Math.min(1, Math.max(0, Math.min(at, 1 - at) / SILENCE - 0.45) / 0.55)
          const inside = (at - SILENCE / 2) / (1 - SILENCE)
          const high = Number(highs[Math.round(Math.min(1, Math.max(0, inside)) * (STEPS - 1))])
          line.lineTo(x + at * box.width, low - high * near * near * (3 - 2 * near) * row * OVERLAP * 0.92)
        }
        // The ground in front hides the feet of the mountains behind.
        const ground = new Path2D(line)
        ground.lineTo(x + (steps - 1) / (STEPS - 1) * box.width, low + row * 0.4)
        ground.lineTo(x, low + row * 0.4)
        pen.fillStyle = back
        pen.fill(ground)
        const colour = index === best ? strong : colours.text
        strokeLine(drawing, line, LINE * s * (index === best ? 1.5 : 1), colour)
        if (letters < 14 || part.short === '') {
          return
        }
        const strength = pen.globalAlpha
        pen.globalAlpha *= drawn
        const value = fitText(pen, withoutUnit(part.value), 'plain', letters, box.width * SILENCE)
        drawText(pen, fitText(pen, part.short, 'plain', letters, box.width * SILENCE), x, low - letters * 0.45, index === best ? colour : colours.quiet)
        drawText(pen, value, x + box.width - value.width, low - letters * 0.45, index === best ? colour : colours.quiet)
        pen.globalAlpha = strength
      })
    }
  }
}
