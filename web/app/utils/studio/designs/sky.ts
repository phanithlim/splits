// The colours of the sky at its top and above the hills, by minutes after midnight.
const HOURS: { at: number, top: string, low: string }[] = [
  { at: 0, top: '#070b1f', low: '#36427a' },
  { at: 270, top: '#0d1436', low: '#5a5796' },
  { at: 335, top: '#2a3a78', low: '#f08a6a' },
  { at: 385, top: '#3f70b4', low: '#ffc68a' },
  { at: 480, top: '#2f86cc', low: '#bfe3f2' },
  { at: 720, top: '#2478c4', low: '#a9daf3' },
  { at: 960, top: '#3179bd', low: '#d5e4e2' },
  { at: 1050, top: '#46589c', low: '#ffb070' },
  { at: 1095, top: '#30356b', low: '#f0706a' },
  { at: 1160, top: '#141b45', low: '#66599a' },
  { at: 1230, top: '#080d24', low: '#3c477f' },
  { at: 1440, top: '#070b1f', low: '#36427a' }
]
const DAY = 1440
const SUNRISE = 345
const SUNSET = 1095
// The video begins before the run, so the light has time to change.
const MINUTES_BEFORE = 50
const LONGEST_RUN = 180
const SUN = 112
const CLOUDS = 5
const BIRDS = 7

// The sky at the time of my run. The sun is a clock, and the front hill is my effort.
export const skyDesign: StudioDesign = {
  name: 'Sky',
  style: 'thing',
  look: { colour: '#6f4bd1', tone: 'dark', effect: 'none' },
  drawings: ['athlete', 'route', 'none'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => ({
    ...toneColours(palette, tone),
    note: WHITE,
    route: WHITE,
    artText: WHITE,
    artQuiet: WHITE,
    art: tone === 'dark' ? palette.dark : palette.deep,
    flake: WHITE
  }),
  layOut: drawing => wordsBelow(drawing, 0.12),
  drawBackground: (drawing, { floor }) => {
    drawSky(drawing, floor)
    return NO_ROOM
  },
  // The words come out of the haze.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && share < 1) {
      pen.globalAlpha *= share
      turnAround(pen, { x: part.x, y: part.y + part.height }, 0, 0.86 + 0.14 * slowDown(share))
    }
  }
}

function skyAt(minute: number): { top: string, low: string } {
  const next = HOURS.findIndex(hour => hour.at > minute)
  const after = HOURS[next]
  const before = HOURS[next - 1]
  if (after === undefined || before === undefined) {
    return { top: '#070b1f', low: '#36427a' }
  }
  const share = (minute - before.at) / (after.at - before.at)
  return { top: mix(before.top, after.top, share), low: mix(before.low, after.low, share) }
}

function drawSky(drawing: Drawing, { low, rise }: PictureFloor) {
  const { pen, size, card, palette, look, moment } = drawing
  const now = card.startedAt + Math.min(LONGEST_RUN, card.duration / 60) * moment.share
  const minute = (now - MINUTES_BEFORE * (1 - moment.share) + DAY) % DAY
  const { top, low: horizon } = skyAt(minute)
  const isDay = minute > SUNRISE - 15 && minute < SUNSET + 15
  const sky = pen.createLinearGradient(0, 0, 0, low)
  sky.addColorStop(0, top)
  sky.addColorStop(1, horizon)
  pen.fillStyle = sky
  pen.fillRect(0, 0, size.width, size.height)
  if (!isDay) {
    drawStars(drawing, low * 0.8)
  }
  drawSun(drawing, minute, now, isDay, { low, rise })
  if (isDay) {
    drawClouds(drawing, low, horizon)
  }

  const front = look.tone === 'dark' ? palette.dark : palette.pale
  // The far hills pass by slowly while I run.
  for (const [layer, share] of [0.28, 0.5, 0.74].entries()) {
    const moved = (moment.second - FINISHED.second) * (8 + layer * 14)
    const hill = Array.from({ length: 28 }, (_, index) => {
      const x = index / 27 * size.width
      const along = (x + moved) / size.width
      const high = 0.5 + 0.28 * Math.sin(along * (5 + layer * 2.3) + layer * 2) + 0.22 * Math.sin(along * (11 + layer * 3) + layer)
      return { x, y: low - rise * (1.75 - layer * 0.42) * (0.55 + 0.6 * high) }
    })
    fillHill(drawing, hill, mix(horizon, mix(front, palette.main, 0.35), share))
  }
  fillHill(drawing, floorEffort(drawing).map(point => ({ x: point.at * size.width, y: low - point.high * rise })), front)
  if (lampPlace(drawing) === 'effort') {
    drawLamps(drawing, floorEffort(drawing).map(point => ({ x: point.at * size.width, y: low - point.high * rise })))
  }
}

// It goes from the left to the right in a day, and the moon does the same at night.
function drawSun({ pen, size, zoom }: Drawing, minute: number, now: number, isDay: boolean, { low, rise }: PictureFloor) {
  const night = DAY - SUNSET + SUNRISE
  const way = isDay ? (minute - SUNRISE) / (SUNSET - SUNRISE) : (minute - SUNSET + DAY) % DAY / night
  const r = SUN * size.scale
  const horizon = low - rise * 2 - r * 0.3
  const x = size.width * (0.17 + 0.66 * Math.min(1, Math.max(0, way)))
  const y = horizon - Math.sin(Math.PI * way) * (horizon - size.top - r * 1.4)
  const light = isDay ? '#fff1bd' : '#eef0f7'
  pen.save()
  pen.fillStyle = light
  pen.shadowColor = light
  pen.shadowBlur = 110 * zoom
  pen.beginPath()
  pen.arc(x, y, r, 0, Math.PI * 2)
  pen.fill()
  pen.restore()
  const clock = `${Math.floor(now / 60) % 24}:${String(Math.floor(now % 60)).padStart(2, '0')}`
  const time = fitText(pen, clock, 'strong', r * 0.66, r * 1.7)
  drawText(pen, time, x - time.width / 2, y + r * 0.23, isDay ? '#8a4b12' : '#3a4470')
}

function drawClouds({ pen, size, moment }: Drawing, low: number, horizon: string) {
  pen.save()
  pen.fillStyle = mix(horizon, WHITE, 0.6)
  pen.globalAlpha = 0.5
  for (let cloud = 0; cloud < CLOUDS; cloud++) {
    const large = (0.7 + chance(cloud + 3) * 0.8) * size.scale
    const wide = size.width + 500
    const x = ((chance(cloud + 13) * wide + (moment.second - FINISHED.second) * (10 + cloud * 5)) % wide + wide) % wide - 250
    const y = low * (0.2 + 0.42 * chance(cloud + 23))
    pen.beginPath()
    pen.roundRect(x - 120 * large, y, 240 * large, 38 * large, 19 * large)
    pen.arc(x - 26 * large, y + 4 * large, 42 * large, 0, Math.PI * 2)
    pen.arc(x + 36 * large, y + 8 * large, 30 * large, 0, Math.PI * 2)
    pen.fill()
  }
  pen.globalAlpha = 0.65
  pen.strokeStyle = INK
  pen.lineCap = 'round'
  pen.lineWidth = 4
  for (let bird = 0; bird < BIRDS; bird++) {
    const flap = Math.sin(moment.second * 7 + bird) * 5
    const x = size.width * (0.56 + chance(bird + 41) * 0.3) + moment.second * 6
    const y = low * (0.34 + chance(bird + 51) * 0.12)
    pen.beginPath()
    pen.moveTo(x - 15, y - 7 - flap)
    pen.quadraticCurveTo(x - 6, y - 8, x, y)
    pen.quadraticCurveTo(x + 6, y - 8, x + 15, y - 7 - flap)
    pen.stroke()
  }
  pen.restore()
}
