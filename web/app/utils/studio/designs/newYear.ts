const FAR_HOUSES = 34
// The last seconds of the year.
const COUNTED_FROM = 3
const NUMBER_SECONDS = 0.8
const WINDOW = { width: 5, height: 7, gapX: 11, gapY: 15 }

// The city at midnight, or on the first morning. Each house is as high as my effort.
export const newYearDesign: StudioDesign = {
  name: 'New Year',
  style: 'festive',
  look: { colour: '#6f4bd1', tone: 'dark', effect: 'fireworks' },
  drawings: ['digits', 'route', 'athlete', 'sports', 'medals', 'days', 'none'],
  line: 'sparkler',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  greeting: card => `Happy New Year ${card.newYear}`,
  wayStarts: COUNTED_FROM * NUMBER_SECONDS,
  colours: (palette, tone) => {
    const words = darkColours(palette)
    if (tone === 'dark') {
      return {
        ...words, unit: LAMP, accent: LAMP, note: LAMP, art: WHITE, route: LAMP,
        kinds: { run: LAMP, strength: WHITE, other: palette.bright },
        sparks: [LAMP, WHITE, palette.bright]
      }
    }
    const { artText, artQuiet, art, route, note, flake, kinds } = lightColours(palette)
    return { ...words, unit: LAMP, accent: LAMP, artText, artQuiet, art, route, note, flake, kinds, sparks: [palette.deep, '#d2451e', '#c98a10'] }
  },
  layOut: drawing => wordsBelow(drawing, 0.15, 'middle', { letters: { note: 92 }, fonts: { note: 'hero' } }),
  drawBackground: (drawing, { floor }) => {
    drawCity(drawing, floor)
    drawCountdown(drawing, floor)
    return NO_ROOM
  },
  // At midnight the words pop up like corks.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    pen.globalAlpha *= Math.min(1, share * 4)
    if (part.name !== 'art' && share < 1) {
      turnAround(pen, middleOf(part), (1 - share) * -0.2, 0.3 + 0.7 * springTo(share))
    }
  }
}

function drawCountdown({ pen, size, moment, colours, zoom }: Drawing, { low }: PictureFloor) {
  if (moment.secondsLeft === 0) {
    return
  }
  const left = moment.secondsLeft / NUMBER_SECONDS
  // From 0 to 1 for each number.
  const passed = Math.ceil(left) - left
  const number = fitText(pen, String(Math.ceil(left)), 'hero', size.width * 0.72, size.width)
  const middle = { x: size.width / 2, y: (size.top + low) / 2 }
  pen.save()
  pen.globalAlpha = Math.min(1, passed * 6, (1 - passed) * 3)
  turnAround(pen, middle, 0, 1.5 - 0.5 * slowDown(passed))
  pen.shadowColor = colours.route
  pen.shadowBlur = 60 * zoom
  drawText(pen, number, middle.x - number.width / 2, middle.y + number.size * 0.36, colours.route)
  pen.restore()
}

function drawCity(drawing: Drawing, { low, rise }: PictureFloor) {
  const { pen, size, palette, look, zoom, moment } = drawing
  const isDark = look.tone === 'dark'
  const night = mix(palette.dark, '#05060d', 0.45)
  const sky = pen.createLinearGradient(0, 0, 0, low)
  sky.addColorStop(0, isDark ? night : mix(palette.main, WHITE, 0.62))
  sky.addColorStop(0.55, isDark ? mix(palette.dark, palette.main, 0.28) : '#fde6cf')
  sky.addColorStop(1, isDark ? mix(palette.main, LAMP, 0.3) : '#ffc078')
  pen.fillStyle = sky
  pen.fillRect(0, 0, size.width, size.height)
  if (isDark) {
    drawStars(drawing, low * 0.8)
  } else {
    // The first sun of the year comes up behind the houses.
    pen.save()
    pen.fillStyle = '#fff3d6'
    pen.shadowColor = '#ffd98a'
    pen.shadowBlur = 140 * zoom
    pen.beginPath()
    pen.arc(size.width * 0.5, low - rise * 1.05 + (1 - moment.start) * 330 * size.scale, 190 * size.scale, 0, Math.PI * 2)
    pen.fill()
    pen.restore()
  }

  pen.fillStyle = isDark ? mix(palette.dark, palette.main, 0.42) : mix(palette.main, '#ffc078', 0.5)
  const wide = size.width / FAR_HOUSES
  for (let house = 0; house < FAR_HOUSES; house++) {
    const height = rise * (0.45 + chance(house + 40) * 0.75)
    pen.fillRect(house * wide, low - height, wide + 1, height + 2)
  }

  const corners = floorEffort(drawing).map(point => ({ x: point.at * size.width, y: low - point.high * rise }))
  const city = new Path2D()
  city.moveTo(0, size.height)
  corners.forEach(corner => city.lineTo(corner.x, corner.y))
  city.lineTo(size.width, size.height)
  city.closePath()
  pen.fillStyle = night
  pen.fill(city)
  // Each house has two corners.
  for (let corner = 0; corner + 1 < corners.length; corner += 2) {
    drawHouse(drawing, corners[corner], corners[corner + 1], low, corner / 2, night)
  }
  if (lampPlace(drawing) === 'effort') {
    drawLamps(drawing, corners)
  }
}

function drawHouse(drawing: Drawing, left: Spot | undefined, right: Spot | undefined, low: number, house: number, night: string) {
  const { pen, size, moment } = drawing
  if (left === undefined || right === undefined) {
    return
  }
  const middle = (left.x + right.x) / 2
  if (chance(house + 90) > 0.72) {
    pen.fillStyle = night
    pen.fillRect(middle - 2, left.y - 34, 4, 36)
  }
  if (moment.share * 1.05 < left.x / size.width) {
    return
  }
  const columns = Math.max(1, Math.floor((right.x - left.x - 8) / WINDOW.gapX))
  const start = middle - (columns * WINDOW.gapX - (WINDOW.gapX - WINDOW.width)) / 2
  const lit = new Path2D()
  for (let y = left.y + 14, row = 0; y < low + 6; y += WINDOW.gapY, row++) {
    for (let column = 0; column < columns; column++) {
      // Now and then somebody switches a lamp on or off.
      const seed = house * 131 + row * 17 + column
      const time = Math.floor(moment.second * 0.35 + chance(seed + 9))
      if (chance(seed + (chance(seed) > 0.85 ? time * 7 : 0)) < 0.58) {
        lit.rect(start + column * WINDOW.gapX, y, WINDOW.width, WINDOW.height)
      }
    }
  }
  pen.fillStyle = chance(house + 60) > 0.3 ? LAMP : '#fff1cf'
  pen.globalAlpha = 0.9
  pen.fill(lit)
  pen.globalAlpha = 1
}

// Small sparks around a line, as if it was drawn with a sparkler.
export function drawSparkles({ pen, moment, colours }: Drawing, line: Spot[], share: number, large: number) {
  const beat = Math.floor(moment.second * 12)
  const sparks = new Path2D()
  line.forEach((spot, index) => {
    const seed = index * 13 + beat * 29
    const angle = chance(seed) * Math.PI * 2
    const from = (10 + chance(seed + 1) * 12) * large
    const to = from + (4 + chance(seed + 2) * 16) * large
    sparks.moveTo(spot.x + Math.cos(angle) * from, spot.y + Math.sin(angle) * from)
    sparks.lineTo(spot.x + Math.cos(angle) * to, spot.y + Math.sin(angle) * to)
  })
  const head = line[line.length - 1]
  if (head !== undefined && share > 0 && share < 1) {
    for (let ray = 0; ray < 30; ray++) {
      const angle = chance(ray + beat * 31) * Math.PI * 2
      const to = 24 + chance(ray + beat * 37) * 60
      sparks.moveTo(head.x + Math.cos(angle) * to * 0.45, head.y + Math.sin(angle) * to * 0.45)
      sparks.lineTo(head.x + Math.cos(angle) * to, head.y + Math.sin(angle) * to)
    }
  }
  pen.save()
  pen.lineCap = 'round'
  pen.lineWidth = Math.max(2, 3 * large)
  pen.globalAlpha *= 0.85
  pen.strokeStyle = colours.route
  pen.stroke(sparks)
  pen.restore()
}

// On the head of an athlete, in the box of 32 by 32 of the figures.
export function drawPartyHat(pen: CanvasRenderingContext2D, head: Spot, colour: string) {
  const { x, y } = head
  const hat = new Path2D()
  hat.moveTo(x - 2.7, y - 2)
  hat.quadraticCurveTo(x, y - 3.2, x + 2.7, y - 2)
  hat.lineTo(x + 0.6, y - 8)
  hat.closePath()
  pen.fillStyle = colour
  pen.fill(hat)
  pen.save()
  pen.clip(hat)
  pen.strokeStyle = LAMP
  pen.lineWidth = 0.9
  for (const down of [3.2, 5.2, 7.2]) {
    pen.beginPath()
    pen.moveTo(x - 4, y - down + 0.8)
    pen.lineTo(x + 4, y - down - 1.2)
    pen.stroke()
  }
  pen.restore()
  pen.fillStyle = LAMP
  pen.beginPath()
  pen.arc(x + 0.6, y - 8, 1, 0, Math.PI * 2)
  pen.fill()
}
