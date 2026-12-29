const MOST_SIGNS = 14
const SIGN = { high: 58, r: 21 }
const FLAG = { high: 104, wide: 54, tall: 35 }

// Stands on the ground of the flight. The far ones are drawn first.
export interface Thing {
  depth: number
  draw: () => void
}

// A sign at each kilometre jumps up when I pass it.
export function signsOf(drawing: Drawing, line: Spot[], camera: Camera): Thing[] {
  const { pen, card, moment, colours, size, look } = drawing
  const s = size.scale
  const colour = colours.route.slice(0, 7)
  const step = [1, 2, 5, 10, 20].find(km => card.kilometres / km <= MOST_SIGNS)
  const things: Thing[] = []
  for (let km = step; step !== undefined && km !== undefined && km < card.kilometres; km += step) {
    const at = km / card.kilometres
    const spot = line[Math.round(at * (line.length - 1))]
    const share = springTo(appear(moment, at, at + 0.02))
    if (spot === undefined || share === 0) {
      continue
    }
    const seen = seenFrom(camera, spot)
    const text = fitText(pen, String(km), 'hero', SIGN.r * 1.2 * s, SIGN.r * 1.7 * s)
    things.push({
      depth: seen.depth,
      draw: () => {
        pen.save()
        turnAround(pen, seen, 0, share)
        const top = seen.y - SIGN.high * s
        pen.strokeStyle = look.tone === 'dark' ? WHITE : INK
        pen.lineWidth = 5 * s
        pen.lineCap = 'round'
        pen.beginPath()
        pen.moveTo(seen.x, seen.y)
        pen.lineTo(seen.x, top)
        pen.stroke()
        pen.fillStyle = colour
        pen.beginPath()
        pen.arc(seen.x, top, SIGN.r * s, 0, Math.PI * 2)
        pen.fill()
        pen.stroke()
        drawText(pen, text, seen.x - text.width / 2, top + SIGN.r * 0.43 * s, readableOn(colour))
        pen.restore()
      }
    })
  }
  return things
}

// A flag in the wind, with the squares of a race.
export function finishOf({ pen, moment, size, look }: Drawing, line: Spot[], camera: Camera): Thing {
  const s = size.scale
  const last = line[line.length - 1]
  const seen = seenFrom(camera, last === undefined ? { x: 0, y: 0 } : last)
  return {
    // Always behind me, or else it would hide me at the finish.
    depth: seen.depth + 12,
    draw: () => {
      const foot = { x: seen.x + 24 * s, y: seen.y - 11 * s }
      const top = foot.y - FLAG.high * s
      pen.save()
      pen.strokeStyle = look.tone === 'dark' ? WHITE : INK
      pen.lineWidth = 5 * s
      pen.lineCap = 'round'
      pen.beginPath()
      pen.moveTo(foot.x, foot.y)
      pen.lineTo(foot.x, top)
      pen.stroke()
      const columns = 6
      const cell = { wide: FLAG.wide * s / columns, high: FLAG.tall * s / 4 }
      const waveAt = (column: number) => Math.sin(column * 0.8 - (moment.second - FINISHED.second) * 5) * column * 0.9 * s
      for (let column = 0; column < columns; column++) {
        for (let row = 0; row < 4; row++) {
          pen.fillStyle = (column + row) % 2 === 0 ? WHITE : INK
          const x = foot.x + column * cell.wide
          const y = top + row * cell.high
          pen.beginPath()
          pen.moveTo(x, y + waveAt(column))
          pen.lineTo(x + cell.wide + 0.6, y + waveAt(column + 1))
          pen.lineTo(x + cell.wide + 0.6, y + cell.high + 0.6 + waveAt(column + 1))
          pen.lineTo(x, y + cell.high + 0.6 + waveAt(column))
          pen.fill()
        }
      }
      pen.restore()
    }
  }
}
