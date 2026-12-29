const DAYS = 31
const KINDS: { name: string, value: Kind }[] = [
  { name: 'Running', value: 'run' },
  { name: 'Strength', value: 'strength' },
  { name: 'Other', value: 'other' }
]
// So many days before the bead of a new day has its full size.
const GROWING_DAYS = 7
const MEDAL = { width: 100, height: 128 }
const GOLD = { face: '#e6b53c', line: '#a87a12', text: '#33260a' }

// The drawing that I chose for the year, in the middle of its box.
export function yearWidget(drawing: Drawing, year: YearArt, box: Box, ground: number): PlacedWidget {
  switch (drawing.look.drawing) {
    case 'tree':
      return treeWidget(drawing, year, box, ground)
    case 'digits':
      return digitsWidget(drawing, year, box)
    case 'medals':
      return medalsWidget(drawing, year.medals, box)
    case 'number':
      return numberWidget(drawing, year.year, box)
    default:
      return daysWidget(drawing, year, box)
  }
}

// A day with two kinds of training is a bead in two colours, each as large as its time.
function addBead(beads: Record<Kind, Path2D>, day: YearDay, x: number, y: number, r: number) {
  let turn = -Math.PI / 2
  for (const part of day.parts) {
    const next = turn + part.seconds / day.seconds * Math.PI * 2
    const bead = beads[part.kind]
    bead.moveTo(x, y)
    bead.arc(x, y, r, turn, next)
    bead.closePath()
    turn = next
  }
}

// Each month is a string of beads. In the video they come day after day.
function daysWidget(drawing: Drawing, { months, today }: YearArt, box: Box): PlacedWidget {
  const { pen, colours, moment } = drawing
  const kinds = KINDS.filter(kind => months.some(month => month.days.some(day => day.parts.some(part => part.kind === kind.value))))
  const rows = kinds.length > 1 ? months.length + 1.4 : months.length
  const row = Math.min(box.height / rows, box.width / 17)
  const letters = Math.min(32, row * 0.74)
  const left = letters * 2.3
  const cell = (box.width - left) / DAYS
  const largest = Math.min(row * 0.48, cell * 0.62)
  const days = months.flatMap(month => month.days)
  const longest = Math.max(1, ...days.map(day => day.seconds))
  const shown = moment.share * (days.length + GROWING_DAYS)

  return inMiddle(box, {
    name: 'art',
    width: box.width,
    height: row * rows,
    draw: (x, y) => {
      const beads: Record<Kind, Path2D> = { run: new Path2D(), strength: new Path2D(), other: new Path2D() }
      const rests = new Path2D()
      let number = 0
      pen.save()
      months.forEach((month, index) => {
        const middle = y + (index + 0.5) * row
        drawText(pen, fitText(pen, month.name, 'plain', letters, left), x, middle + letters * 0.35, colours.artQuiet)
        month.days.forEach((day, place) => {
          number++
          const spot = x + left + (place + 0.5) * cell
          const grown = Math.min(1, Math.max(0, (shown - number) / GROWING_DAYS))
          if (day.seconds > 0 && grown > 0) {
            addBead(beads, day, spot, middle, Math.max(3, Math.sqrt(day.seconds / longest) * largest) * grown)
          } else if (day.date <= today) {
            rests.moveTo(spot + 2.4, middle)
            rests.arc(spot, middle, 2.4, 0, Math.PI * 2)
          }
        })
      })
      pen.save()
      pen.globalAlpha *= 0.45
      pen.fillStyle = colours.artQuiet
      pen.fill(rests)
      pen.restore()
      for (const kind of kinds) {
        setGlow(drawing, colours.kinds[kind.value], 22)
        pen.fillStyle = colours.kinds[kind.value]
        pen.fill(beads[kind.value])
      }
      pen.restore()
      if (kinds.length > 1) {
        drawKey(drawing, kinds, x + left, y + row * (months.length + 0.9), letters)
      }
    }
  })
}

// Which colour is which training.
function drawKey({ pen, colours }: Drawing, kinds: typeof KINDS, x: number, middle: number, letters: number) {
  let left = x
  for (const kind of kinds) {
    const name = fitText(pen, kind.name, 'plain', letters, Infinity)
    pen.fillStyle = colours.kinds[kind.value]
    pen.beginPath()
    pen.arc(left + letters * 0.35, middle, letters * 0.35, 0, Math.PI * 2)
    pen.fill()
    drawText(pen, name, left + letters, middle + letters * 0.35, colours.artQuiet)
    left += letters * 2.2 + name.width
  }
}

function medalsWidget(drawing: Drawing, medals: YearMedal[], box: Box): PlacedWidget {
  const { pen, colours, moment, size } = drawing
  const words = 104 * size.scale
  const column = box.width / medals.length
  const scale = Math.min(column * 0.88 / MEDAL.width, (box.height - words) / MEDAL.height, 3.2)
  const height = MEDAL.height * scale

  return inMiddle(box, {
    name: 'art',
    width: box.width,
    height: height + words,
    draw: (x, y) => {
      medals.forEach((medal, index) => {
        const middle = x + (index + 0.5) * column
        const hung = appear(moment, 0.08 + index * 0.24, 0.32 + index * 0.24)
        pen.save()
        pen.globalAlpha *= hung
        pen.translate(middle, y)
        // It swings, as if just hung up.
        pen.rotate(Math.sin(hung * Math.PI * 3) * (1 - hung) * 0.3)
        pen.scale(scale, scale)
        pen.translate(-MEDAL.width / 2, 0)
        drawMedal(drawing, medal)
        pen.restore()

        pen.save()
        pen.globalAlpha *= hung
        const name = fitText(pen, medal.name, 'strong', 40 * size.scale, column - 20)
        const when = fitText(pen, medal.when, 'plain', 32 * size.scale, column - 20)
        drawText(pen, name, middle - name.width / 2, y + height + words - 48 * size.scale, colours.artText)
        drawText(pen, when, middle - when.width / 2, y + height + words - 8 * size.scale, colours.artQuiet)
        pen.restore()
      })
    }
  })
}

// In a box of 100 by 128. Gold stays gold in every palette.
function drawMedal(drawing: Drawing, medal: YearMedal) {
  const { pen, colours } = drawing
  MEDAL_RIBBONS.forEach((ribbon, index) => {
    const path = new Path2D(ribbon)
    pen.fillStyle = colours.kinds[medal.ribbon]
    pen.fill(path)
    if (index === 1) {
      pen.fillStyle = 'rgb(0 0 0 / 0.25)'
      pen.fill(path)
    }
  })
  pen.save()
  setGlow(drawing, GOLD.face, 22)
  pen.fillStyle = GOLD.face
  pen.beginPath()
  pen.arc(50, 84, 43, 0, Math.PI * 2)
  pen.fill()
  pen.restore()
  pen.strokeStyle = GOLD.line
  pen.lineWidth = 1.5
  pen.beginPath()
  pen.arc(50, 84, 36.5, 0, Math.PI * 2)
  pen.stroke()
  const value = fitText(pen, medal.value, 'hero', 30, 66)
  const unit = fitText(pen, medal.unit, 'plain', 12, 60)
  drawText(pen, value, 50 - value.width / 2, 91, GOLD.text)
  drawText(pen, unit, 50 - unit.width / 2, 106, GOLD.text)
}

// The athletes stand on columns as high as the hours of their sport.
export function sportsWidget(drawing: Drawing, sports: SportTotal[], box: Box): PlacedWidget {
  const { pen, colours, moment, size } = drawing
  const words = 92 * size.scale
  const column = box.width / Math.max(3, sports.length)
  const athlete = Math.min(column * 0.86, box.height * 0.4)
  const free = box.height - words - athlete
  const most = Math.max(1, ...sports.map(sport => sport.hours))

  return inMiddle(box, {
    name: 'art',
    width: column * sports.length,
    height: box.height,
    draw: (x, y) => {
      const ground = y + box.height - words
      sports.forEach((sport, index) => {
        const middle = x + (index + 0.5) * column
        const height = Math.max(8, sport.hours / most * free) * appear(moment, 0, 0.9)
        const hop = moment.share < 1 ? Math.abs(Math.sin(moment.second * 5 + index)) * athlete * 0.06 : 0
        const hours = fitText(pen, formatNumber(Math.round(sport.hours * moment.share), 'h'), 'strong', 46 * size.scale, column - 16)
        const name = fitText(pen, sport.sport, 'plain', 32 * size.scale, column - 16)
        pen.save()
        setGlow(drawing, colours.kinds[sport.kind], 22)
        pen.fillStyle = colours.kinds[sport.kind]
        pen.fillRect(middle - column * 0.42, ground - height, column * 0.84, height)
        drawAthlete(drawing, sport.sport, middle - athlete / 2, ground - height - hop, athlete)
        pen.restore()
        drawText(pen, hours, middle - hours.width / 2, ground + 46 * size.scale, colours.artText)
        drawText(pen, name, middle - name.width / 2, ground + 84 * size.scale, colours.artQuiet)
      })
    }
  })
}
