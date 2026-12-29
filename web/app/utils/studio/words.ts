export type WordWidgets = Partial<Record<WidgetName, Widget>>

export interface WordRules {
  widest: number
  // The height of the letters, before the scale of the picture.
  letters: Partial<Record<WidgetName, number>>
  fonts: Partial<Record<WidgetName, StudioFont>>
  // Three equal columns, close together, one under the other, or a list with the values at the right.
  figures: 'columns' | 'row' | 'stack' | 'list'
  // Where the unit stands, or a number that reads from the bottom to the top.
  amount: 'beside' | 'above' | 'turned'
}

const LETTERS: Record<WidgetName, number> = { effort: 0, art: 0, note: 52, title: 58, amount: 268, figures: 66, place: 44, date: 36, mark: 46 }
// A year needs more room for its drawing.
const YEAR_LETTERS = { title: 84, amount: 200 }
const FONTS: Record<WidgetName, StudioFont> = {
  effort: 'plain', art: 'plain', note: 'strong', title: 'strong', amount: 'hero', figures: 'strong', place: 'strong', date: 'plain', mark: 'hero'
}
// How high a capital is. The letters of an old game fill their whole square.
const CAP_HEIGHT: Record<StudioFont, number> = { hero: 0.72, strong: 0.72, plain: 0.72, printed: 0.72, written: 0.72, pixel: 0.9 }
const USUAL_DEPTH = 0.24
// They also have no air under them.
const PIXEL_AIR = 0.4
const COLUMN_GAP = 76
const NAME_SHARE = 0.52
const LARGEST_UNIT = 84

interface TextRules {
  letters: number
  font: StudioFont
}

// Only the words that are on the picture. An empty text has no place.
export function wordWidgets(drawing: Drawing, wanted: Partial<WordRules> = {}): WordWidgets {
  const { card, choices, colours, size } = drawing
  const rules: WordRules = { widest: size.width - 2 * size.side, letters: {}, fonts: {}, figures: 'columns', amount: 'beside', ...wanted }
  const letters = { ...LETTERS, ...(card.year === null ? {} : YEAR_LETTERS), ...rules.letters }
  const fonts = { ...FONTS, ...rules.fonts }
  const words: WordWidgets = {}

  const add = (name: WidgetName, text: string, colour: string) => {
    if (text.trim() !== '' && !choices.hidden.includes(name)) {
      words[name] = textWidget(drawing, name, text.trim(), { letters: letters[name] * size.scale, font: fonts[name] }, rules.widest, colour)
    }
  }
  add('mark', 'Splits', colours.accent)
  add('date', card.when, colours.quiet)
  add('title', choices.title, colours.title)
  add('note', noteOf(card, choices), colours.note)

  if (choices.place.trim() !== '') {
    words.place = placeWidget(drawing, { letters: letters.place * size.scale, font: fonts.place }, rules.widest)
  }
  const figures = smallFigures(card, chosenAmount(card, choices).name).filter(figure => choices.figures.includes(figure.name))
  if (figures.length > 0) {
    const text = { letters: letters.figures * size.scale, font: fonts.figures }
    words.figures = rules.figures === 'list' ? listWidget(drawing, figures, text, rules.widest) : figuresWidget(drawing, figures, text, rules)
  }
  if (!choices.hidden.includes('amount')) {
    words.amount = amountWidget(drawing, { letters: letters.amount * size.scale, font: fonts.amount }, rules)
  }
  return words
}

function textWidget({ pen }: Drawing, name: WidgetName, text: string, { letters, font }: TextRules, widest: number, colour: string): Widget {
  const fitted = fitText(pen, text, font, letters, widest)
  const line = letters * (CAP_HEIGHT[font] + 0.02)
  // The space under a text is enough for a p or a g, not for more.
  const deeper = Math.max(font === 'pixel' ? letters * PIXEL_AIR : 0, fitted.depth - letters * USUAL_DEPTH)
  return { name, width: fitted.width, height: line + deeper, draw: (x, y) => drawText(pen, fitted, x, y + line, colour) }
}

function placeWidget({ pen, choices, colours, size }: Drawing, { letters, font }: TextRules, widest: number): Widget {
  const indent = letters + 6 * size.scale
  const fitted = fitText(pen, choices.place.trim(), font, letters, widest - indent)
  const height = letters * 0.84
  return {
    name: 'place',
    width: indent + fitted.width,
    height,
    draw: (x, y) => {
      drawPin(pen, x - 5 * size.scale, y, letters, colours.accent)
      drawText(pen, fitted, x + indent, y + height, colours.text)
    }
  }
}

function figuresWidget(drawing: Drawing, figures: StudioFigure[], { letters, font }: TextRules, rules: WordRules): Widget {
  const { pen, colours, size } = drawing
  const column = rules.widest / MOST_FIGURES
  const widest = rules.figures === 'stack' ? rules.widest : column - 24
  const nameLine = letters * (CAP_HEIGHT[font] + 0.34)
  const cell = nameLine + letters * 0.4
  const step = cell + letters * 0.52
  const names = font === 'strong' ? 'plain' : font
  let left = 0
  const parts = figures.map((figure, index) => {
    const value = fitText(pen, figure.value, font, letters, widest)
    const name = fitText(pen, figure.name, names, letters * NAME_SHARE, widest)
    const width = Math.max(value.width, name.width)
    const x = { columns: index * column, row: left, stack: 0 }[rules.figures as 'columns' | 'row' | 'stack']
    left += width + COLUMN_GAP * size.scale
    return { figure, value, name, x, y: rules.figures === 'stack' ? index * step : 0, right: x + width }
  })
  return {
    name: 'figures',
    width: Math.max(...parts.map(part => part.right)),
    height: cell + Math.max(...parts.map(part => part.y)),
    draw: (x, y) => {
      parts.forEach((part) => {
        const value = fitText(pen, figureText(drawing, part.figure), font, part.value.size, widest)
        drawText(pen, value, x + part.x, y + part.y + cell, colours.text)
        drawText(pen, part.name, x + part.x, y + part.y + cell - nameLine, colours.quiet)
      })
    }
  }
}

// Like on a receipt: the name at the left and the value at the right.
function listWidget(drawing: Drawing, figures: StudioFigure[], { letters, font }: TextRules, widest: number): Widget {
  const { pen, colours } = drawing
  const row = letters * 1.55
  return {
    name: 'figures',
    width: widest,
    height: row * figures.length - letters * 0.8,
    draw: (x, y) => {
      figures.forEach((figure, index) => {
        const value = fitText(pen, figureText(drawing, figure), font, letters, widest / 2)
        const line = y + letters * 0.75 + index * row
        drawText(pen, fitText(pen, figure.name, font, letters, widest / 2), x, line, colours.quiet)
        drawText(pen, value, x + widest - value.width, line, colours.text)
      })
    }
  }
}

function amountWidget(drawing: Drawing, { letters: largest, font }: TextRules, { widest, amount: shape }: WordRules): Widget {
  const { pen, card, choices, colours, size, moment } = drawing
  const amount = chosenAmount(card, choices)
  const share = isLive(drawing, amount.name) ? moment.share : 1
  const unitLetters = Math.min(LARGEST_UNIT * size.scale, largest * 0.42)
  const unit = fitText(pen, amount.unit, font === 'hero' ? 'strong' : font, unitLetters, widest)
  const gap = amount.unit === '' ? 0 : 16 * size.scale
  const isAbove = shape === 'above'
  const free = isAbove ? widest : widest - unit.width - gap
  const wanted = fitText(pen, amountText(amount), font, largest, Infinity)
  const letters = largest * Math.min(1, free / wanted.width)
  const full = fitText(pen, amountText(amount), font, letters, Infinity)
  const high = letters * CAP_HEIGHT[font]

  // Digits have empty space at their left side. On the way they can be wider than at the end, and would touch the unit.
  const drawNumber = (x: number, line: number) => {
    drawText(pen, fitText(pen, amountText(amount, share), font, letters, Infinity), x - letters * 0.03, line, colours.number, full.width)
  }
  if (isAbove) {
    const width = Math.max(full.width, unit.width)
    const height = high + (amount.unit === '' ? 0 : unitLetters * 1.1)
    return {
      name: 'amount',
      width,
      height,
      draw: (x, y) => {
        // In the middle while it counts too. All digits are taken as equal, so it does not shake.
        const shown = amountText(amount, share)
        const wide = (text: string) => fitText(pen, text.replace(/\d/g, '0'), font, letters, Infinity).width
        const aside = (wide(amountText(amount)) - wide(shown)) / 2
        drawNumber(x + (width - full.width) / 2 + aside, y + high)
        drawText(pen, unit, x + (width - unit.width) / 2, y + height, colours.unit)
      }
    }
  }
  const width = full.width + gap + unit.width
  const drawBoth = (x: number, line: number) => {
    drawNumber(x, line)
    drawText(pen, unit, x + full.width + gap, line, colours.unit)
  }
  if (shape === 'turned') {
    // A comma hangs under the line.
    return {
      name: 'amount',
      width: high + full.depth,
      height: width,
      draw: (x, y) => {
        pen.save()
        pen.translate(x + high, y + width)
        pen.rotate(-Math.PI / 2)
        drawBoth(0, 0)
        pen.restore()
      }
    }
  }
  return { name: 'amount', width, height: high, draw: (x, y) => drawBoth(x, y + high) }
}
