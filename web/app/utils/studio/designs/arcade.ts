const PIXEL = 9
const LEVELS = 12
const STEPS_PER_SECOND = 5
const JUMP_FROM = 0.3
const JUMP_TO = 0.72
const GAP = 2

// An old game. Each kilometre, day or month is a platform, and I jump from one to the next.
export const arcadeDesign: StudioDesign = {
  name: 'Arcade',
  style: 'game',
  look: { colour: '#6f4bd1', tone: 'dark', effect: 'none' },
  drawings: ['level'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 0.8,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    return tone === 'dark' ? { ...colours, title: LAMP } : { ...colours, ...allOnMain(palette), flake: WHITE }
  },
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, {
      letters: { title: 42, amount: 128, figures: 38, date: 24, place: 28, note: 32, mark: 32 },
      fonts: { title: 'pixel', amount: 'pixel', figures: 'pixel', date: 'pixel', place: 'pixel', note: 'pixel', mark: 'pixel' }
    })
    const text = stackDown(drawing, words, ['title', 'amount', 'figures', 'place', 'note'], box, box.y)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const ground = row.widgets.length === 0 ? size.height - size.bottom * 0.4 : row.top + 4 * s
    const top = text.end + 130 * s
    const level = { x: 0, y: top, width: size.width, height: Math.max(180, ground - top) }
    return { floor: { low: ground, rise: 0 }, widgets: [levelWidget(drawing, level), ...text.widgets, ...row.widgets] }
  },
  drawBackground: (drawing, { floor }) => {
    drawPixelSky(drawing, floor.low)
    return NO_ROOM
  },
  // The words blink like on the first screen of a game.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && share < 1) {
      pen.globalAlpha *= Math.floor(share * 5) % 2
    }
  }
}

function allOnMain(palette: Palette): Partial<StudioColours> {
  const quiet = withAlpha(palette.onMain, 0.78)
  return { ...artOnMain(palette), title: palette.onMain, number: palette.onMain, unit: palette.onMain, text: palette.onMain, quiet, accent: palette.onMain }
}

function drawPixelSky({ pen, size, palette, look, moment }: Drawing, ground: number) {
  const isDark = look.tone === 'dark'
  pen.fillStyle = isDark ? palette.dark : palette.main
  pen.fillRect(0, 0, size.width, size.height)
  if (isDark) {
    pen.fillStyle = withAlpha(WHITE, 0.55)
    for (let star = 0; star < 70; star++) {
      const large = chance(star + 3) > 0.85 ? PIXEL : PIXEL / 2
      pen.fillRect(toPixel(chance(star + 11) * size.width), toPixel(chance(star + 211) * ground), large, large)
    }
  }
  // The far hills are steps too, and pass by slowly.
  const hills = isDark ? mix(palette.dark, palette.main, 0.28) : mix(palette.main, INK, 0.14)
  pen.fillStyle = hills
  const step = PIXEL * 4
  for (let x = 0; x < size.width; x += step) {
    const along = (x + (moment.share - 1) * 260) / size.width
    const high = 0.55 + 0.25 * Math.sin(along * 7) + 0.2 * Math.sin(along * 13 + 2)
    const top = toPixel(ground - high * 260 * size.scale)
    pen.fillRect(x, top, step + 1, ground - top)
  }
  const cloud = isDark ? withAlpha(WHITE, 0.12) : withAlpha(WHITE, 0.5)
  for (let index = 0; index < 4; index++) {
    const x = (chance(index + 21) * 1300 - (moment.share - 1) * 180 * (1 + index * 0.3)) % 1300 - 150
    drawPixels(pen, PIXEL_ART.cloud, toPixel(x), toPixel(ground * (0.42 + index * 0.09)), PIXEL * 1.4, [cloud, cloud])
  }
  pen.fillStyle = isDark ? mix(palette.dark, '#000000', 0.5) : mix(palette.main, INK, 0.35)
  pen.fillRect(0, ground, size.width, size.height - ground)
  pen.fillStyle = withAlpha(isDark ? palette.bright : palette.onMain, 0.12)
  for (let row = 0; ground + row * PIXEL * 5 < size.height; row++) {
    for (let x = row % 2 * PIXEL * 5; x < size.width; x += PIXEL * 10) {
      pen.fillRect(x, ground + PIXEL * 2 + row * PIXEL * 5, PIXEL * 5, PIXEL)
    }
  }
}

function toPixel(place: number): number {
  return Math.round(place / PIXEL) * PIXEL
}

// On which platform I am, and how far in the jump to the next one.
function runnerAt(count: number, { share }: StudioMoment): { index: number, jump: number, along: number } {
  const place = share * (count - 1)
  const index = Math.min(count - 1, Math.floor(place))
  const along = place - index
  return { index, along, jump: Math.min(1, Math.max(0, (along - JUMP_FROM) / (JUMP_TO - JUMP_FROM))) }
}

function levelWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, moment, palette, look, colours } = drawing
  const isDark = look.tone === 'dark'
  const levels = levelsOf(card, LEVELS)
  const best = bestPart(levels)
  const column = box.width / levels.length
  const wall = isDark ? mix(palette.dark, palette.main, 0.62) : mix(palette.main, INK, 0.55)
  const grass = isDark ? palette.bright : WHITE
  const highOf = (level: StudioPart) => level.value === '' && level.name !== '' ? 0.1 : 0.2 + level.high * 0.62
  const here = runnerAt(levels.length, moment)
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      const low = y + box.height
      const tops = levels.map(level => low - toPixel(highOf(level) * box.height))
      levels.forEach((level, index) => {
        const left = x + index * column + GAP / 2 * PIXEL
        const wide = column - GAP * PIXEL
        const top = Number(tops[index])
        const isReached = index < here.index || (index === here.index && moment.share > 0) || (index === here.index + 1 && here.jump === 1)
        const colour = index === best ? LAMP : grass
        pen.fillStyle = wall
        pen.fillRect(left, top, wide, low - top)
        drawBricks(pen, { x: left, y: top + 3 * PIXEL, width: wide, height: low - top - 3 * PIXEL }, withAlpha(INK, 0.28))
        pen.fillStyle = isReached ? colour : mix(wall, colour, 0.35)
        pen.fillRect(left, top, wide, 2 * PIXEL)
        drawLevelWords(drawing, level, { x: left, y: top + 3 * PIXEL, width: wide, height: low - top - 3 * PIXEL }, isReached)
        // The last one has the flag.
        if (index < levels.length - 1 && (level.value !== '' || level.name === '')) {
          drawCoin(drawing, left + wide / 2, top, isReached, index === here.index ? here.along : 1)
        }
      })
      // The flag stands on the last platform.
      const pole = x + box.width - PIXEL * 3
      const last = Number(tops[levels.length - 1])
      const raised = 4 + 13 * (moment.share === 1 ? 1 : appear(moment, 0.94, 1))
      pen.fillStyle = colours.text
      pen.fillRect(pole, last - 19 * PIXEL, PIXEL, 19 * PIXEL)
      pen.save()
      pen.translate(pole + PIXEL, last - raised * PIXEL + 3 * PIXEL)
      pen.scale(-1, 1)
      drawPixels(pen, PIXEL_ART.flag, 0, 0, PIXEL, [LAMP, LAMP])
      pen.restore()
      drawRunner(drawing, here, tops, x, column)
    }
  }
}

function drawBricks(pen: CanvasRenderingContext2D, wall: Box, colour: string) {
  pen.fillStyle = colour
  for (let row = 1; row * PIXEL * 4 < wall.height; row++) {
    pen.fillRect(wall.x, wall.y + row * PIXEL * 4, wall.width, PIXEL / 3)
  }
}

// The value reads from the bottom to the top when the platform is thin.
function drawLevelWords({ pen, size }: Drawing, level: StudioPart, wall: Box, isReached: boolean) {
  const s = size.scale
  const value = withoutUnit(level.value)
  const flat = Math.min(34 * s, (wall.width - 10) / Math.max(1, value.length))
  const strength = pen.globalAlpha
  pen.globalAlpha *= isReached ? 1 : 0.4
  if (flat >= 22 * s) {
    const text = fitText(pen, value, 'pixel', flat, wall.width)
    drawText(pen, text, wall.x + (wall.width - text.width) / 2, wall.y + flat * 1.7, WHITE)
  } else if (value !== '') {
    const text = fitText(pen, value, 'pixel', Math.min(30 * s, wall.width * 0.44), Math.max(20, wall.height - 60 * s))
    pen.save()
    pen.translate(wall.x + wall.width / 2 + text.size / 2, wall.y + 14 + text.width)
    pen.rotate(-Math.PI / 2)
    drawText(pen, text, 0, 0, WHITE)
    pen.restore()
  }
  const small = Math.min(22 * s, (wall.width - 4) / Math.max(1, level.short.length))
  if (small >= 12) {
    const name = fitText(pen, level.short, 'pixel', small, wall.width)
    drawText(pen, name, wall.x + (wall.width - name.width) / 2, wall.y + wall.height - 14 * s, withAlpha(WHITE, 0.75))
  }
  pen.globalAlpha = strength
}

// It jumps up when I take it.
function drawCoin({ pen, moment }: Drawing, middle: number, top: number, isTaken: boolean, along: number) {
  const pixel = PIXEL * 0.75
  const jump = isTaken && moment.share < 1 ? Math.sin(Math.min(1, along * 3) * Math.PI) * 40 : 0
  const thin = isTaken ? 1 : Math.abs(Math.cos(moment.second * 3 + middle))
  pen.save()
  pen.translate(middle, top - PIXEL * 17 - jump)
  pen.scale(Math.max(0.15, thin), 1)
  pen.globalAlpha *= isTaken ? 1 : 0.55
  drawPixels(pen, PIXEL_ART.coin, -3 * pixel, 0, pixel, [LAMP, '#b7791f'])
  pen.restore()
}

function drawRunner({ pen, card, moment, palette, look }: Drawing, { index, jump, along }: { index: number, jump: number, along: number }, tops: number[], x: number, column: number) {
  const from = Number(tops[index])
  const next = tops[index + 1]
  const to = next === undefined ? from : next
  // Higher than both platforms, and always a little.
  const hop = Math.sin(jump * Math.PI) * (PIXEL * 9 + Math.max(0, from - to) * 0.35)
  const ground = from + (to - from) * jump - hop
  const isRunning = moment.share > 0 && moment.share < 1 && (jump === 0 || jump === 1)
  const isStep = !isRunning || Math.floor(moment.second * STEPS_PER_SECOND * 2) % 2 === 0
  const [step, pass] = travelOf(card.sport) === 'ride' ? [PIXEL_ART.riderStep, PIXEL_ART.riderPass] : [PIXEL_ART.runnerStep, PIXEL_ART.runnerPass]
  const wide = PIXEL * (travelOf(card.sport) === 'ride' ? 14 : 12)
  const left = x + (index + 0.5 + along) * column - wide / 2
  const isDark = look.tone === 'dark'
  // At the finish I hold the pole, on my own platform.
  drawPixels(pen, isStep ? step : pass, Math.min(left, x + column * tops.length - wide - PIXEL / 2), ground, PIXEL, [isDark ? palette.main : LAMP, isDark ? WHITE : INK])
}
