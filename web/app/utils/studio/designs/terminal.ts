const BAR = 62
const EDGE = 48
const CORNER = 26
const BLOCKS = 26
const LIGHTS = ['#ff5f57', '#febc2e', '#28c840']
const BLINKS_PER_SECOND = 1.6

// A window with my training as the answer to a command.
export const terminalDesign: StudioDesign = {
  name: 'Terminal',
  style: 'developer',
  look: { colour: '#1e8a55', tone: 'dark', effect: 'none' },
  drawings: ['bars', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 0.8,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    return { ...colours, title: colours.accent, number: colours.text, note: colours.accent, flake: palette.onMain }
  },
  layOut: (drawing) => {
    const { size, look, card } = drawing
    const s = size.scale
    const safe = safeBox(drawing)
    const window = { ...safe, x: safe.x - 34, width: safe.width + 68 }
    const box = { x: window.x + EDGE, y: window.y + (BAR + EDGE) * s, width: window.width - 2 * EDGE, height: window.height - (BAR + 2 * EDGE) * s }
    const words = wordWidgets(drawing, {
      widest: box.width,
      letters: { title: 46, date: 32, amount: 150, figures: 42, place: 36, note: 40, mark: 36 },
      fonts: { title: 'printed', date: 'printed', amount: 'printed', figures: 'printed', place: 'printed', note: 'printed', mark: 'printed' },
      figures: 'list'
    })
    const commands = asCommands(drawing, { ...words, ...typedWords(drawing, box.width - 90 * s) })
    const top = stackDown(drawing, commands, ['title', 'date', 'amount', 'figures', 'place'], box, box.y)
    const end = stackUp(drawing, commands, ['note'], box, box.y + box.height)
    const mark = words.mark === undefined ? [] : [placed(words.mark, box.x + box.width - words.mark.width, window.y + (BAR * s - words.mark.height) / 2)]
    const widgets = [...top.widgets, ...end.widgets, ...mark]
    const free = { ...box, y: top.end + 14 * s, height: end.top - 60 * s - top.end - 14 * s }
    if (look.drawing === 'bars' && free.height > 90) {
      widgets.unshift(barsWidget(drawing, free, levelsOf(card, 12)))
    }
    return { floor: { low: free.y + free.height, rise: 0 }, widgets, card: window }
  },
  drawBackground: ({ pen, size, palette, look, zoom }, { card }) => {
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? mix(palette.main, palette.dark, 0.35) : palette.main
    pen.fillRect(0, 0, size.width, size.height)
    if (card === undefined) {
      return NO_ROOM
    }
    const bar = BAR * size.scale
    pen.save()
    pen.shadowColor = 'rgb(0 0 0 / 0.45)'
    pen.shadowBlur = 60 * zoom
    pen.shadowOffsetY = 24 * zoom
    pen.fillStyle = isDark ? mix(palette.dark, '#000000', 0.3) : '#fdfdfc'
    pen.beginPath()
    pen.roundRect(card.x, card.y, card.width, card.height, CORNER)
    pen.fill()
    pen.restore()
    pen.fillStyle = isDark ? mix(palette.dark, WHITE, 0.09) : '#e9edec'
    pen.beginPath()
    pen.roundRect(card.x, card.y, card.width, bar, [CORNER, CORNER, 0, 0])
    pen.fill()
    LIGHTS.forEach((light, index) => {
      pen.fillStyle = light
      pen.beginPath()
      pen.arc(card.x + EDGE + index * 38 * size.scale, card.y + bar / 2, 11 * size.scale, 0, Math.PI * 2)
      pen.fill()
    })
    return NO_ROOM
  },
  // Each line is typed, letter by letter.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art' && part.name !== 'mark') {
      const share = comeIn(moment, part.name)
      writeOut(pen, part, Math.floor(share * 24) / 24)
    }
  }
}

// The sign and the cursor need room beside them.
function typedWords(drawing: Drawing, widest: number): WordWidgets {
  const { title, note } = wordWidgets(drawing, { widest, letters: { title: 46, note: 40 }, fonts: { title: 'printed', note: 'printed' } })
  return { title, note }
}

// What I typed has a sign before it, and what the computer answered has none.
function asCommands(drawing: Drawing, words: WordWidgets): WordWidgets {
  const { pen, size, colours, moment } = drawing
  const indent = 44 * size.scale
  const command = (widget: Widget | undefined, hasCursor: boolean): Widget | undefined => {
    if (widget === undefined) {
      return undefined
    }
    const line = widget.height
    return {
      ...widget,
      width: widget.width + indent + (hasCursor ? line : 0),
      draw: (x, y) => {
        // An arrow that is drawn, because not every font has one.
        pen.save()
        pen.strokeStyle = colours.quiet
        pen.lineWidth = 6 * size.scale
        pen.beginPath()
        pen.moveTo(x + 4, y + line * 0.18)
        pen.lineTo(x + 4 + line * 0.36, y + line * 0.52)
        pen.lineTo(x + 4, y + line * 0.86)
        pen.stroke()
        pen.restore()
        widget.draw(x + indent, y)
        const isOn = moment.share < 1 && Math.floor(moment.second * BLINKS_PER_SECOND * 2) % 2 === 0
        if (hasCursor && (isOn || moment.share === 1)) {
          pen.fillStyle = colours.text
          pen.fillRect(x + indent + widget.width + 12, y - line * 0.05, line * 0.6, line * 1.15)
        }
      }
    }
  }
  return { ...words, title: command(words.title, words.note === undefined), note: command(words.note, true) }
}

// A bar of small blocks for each part, like the progress of a download.
function barsWidget(drawing: Drawing, free: Box, levels: StudioPart[]): PlacedWidget {
  const { pen, size, colours, moment } = drawing
  const s = size.scale
  const row = Math.min(64 * s, free.height / levels.length)
  const letters = Math.min(34 * s, row * 0.66)
  const height = row * levels.length
  const best = bestPart(levels)
  return {
    name: 'art',
    x: free.x,
    y: free.y + Math.min(40 * s, (free.height - height) / 2),
    width: free.width,
    height,
    draw: (x, y) => {
      const names = levels.map(level => fitText(pen, level.short, 'printed', letters, free.width * 0.26))
      const values = levels.map(level => fitText(pen, level.value, 'printed', letters, free.width * 0.28))
      const left = x + Math.max(...names.map(name => name.width)) + (names.some(name => name.width > 0) ? letters * 0.8 : 0)
      const right = x + free.width - Math.max(...values.map(value => value.width)) - (values.some(value => value.width > 0) ? letters * 0.8 : 0)
      const block = (right - left) / BLOCKS
      levels.forEach((level, index) => {
        const from = index / levels.length * 0.75
        const shown = appear(moment, from, from + 0.25)
        const name = names[index]
        const value = values[index]
        if (shown === 0 || name === undefined || value === undefined) {
          return
        }
        const line = y + (index + 0.5) * row + letters * 0.34
        const isBest = index === best
        drawText(pen, name, x, line, isBest ? colours.accent : colours.quiet)
        const filled = level.value === '' && level.name !== '' ? 0 : Math.max(1, Math.round(level.high * BLOCKS))
        const now = new Path2D()
        const rest = new Path2D()
        for (let step = 0; step < BLOCKS; step++) {
          const path = step < filled * shown ? now : rest
          path.rect(left + step * block, y + (index + 0.5) * row - letters * 0.42, block * 0.8, letters * 0.84)
        }
        pen.fillStyle = withAlpha(colours.accent, 0.16)
        pen.fill(rest)
        pen.fillStyle = isBest ? colours.text : colours.accent
        pen.fill(now)
        if (shown === 1) {
          drawText(pen, value, x + free.width - value.width, line, isBest ? colours.text : colours.quiet)
        }
      })
    }
  }
}
