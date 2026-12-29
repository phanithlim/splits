const SPACE_ABOVE_ROW = 52
const SPACE_BELOW: Record<WidgetName, number> = {
  effort: 0, art: 0, date: 24, mark: 0, place: 26, figures: 48, amount: 46, title: 34, note: 40
}

// A part of the picture. It is drawn from its top left corner.
export interface Widget {
  name: WidgetName
  width: number
  height: number
  draw: (x: number, y: number) => void
}

export interface PlacedWidget extends Widget {
  x: number
  y: number
  // On a card that hangs a little crooked.
  turn?: number
}

// Where the effort line stands, also when it is the border between two fields.
export interface PictureFloor {
  low: number
  rise: number
}

export interface PictureLayout {
  // From the back to the front.
  widgets: PlacedWidget[]
  floor: PictureFloor
  // The paper that the words are on.
  card?: Box
}

export function placed(widget: Widget, x: number, y: number): PlacedWidget {
  return { ...widget, x, y }
}

export function inMiddle(box: Box, widget: Widget): PlacedWidget {
  return placed(widget, box.x + (box.width - widget.width) / 2, box.y + (box.height - widget.height) / 2)
}

// What is left when the apps have taken their edges.
export function safeBox({ size }: Drawing): Box {
  return { x: size.side, y: size.top, width: size.width - 2 * size.side, height: size.height - size.top - size.bottom }
}

type Side = 'left' | 'middle' | 'right'

function besideOf(box: Box, width: number, side: Side): number {
  return { left: box.x, middle: box.x + (box.width - width) / 2, right: box.x + box.width - width }[side]
}

// One above the other, from the bottom up.
export function stackUp({ size }: Drawing, words: WordWidgets, names: WidgetName[], box: Box, bottom: number, side: Side = 'left'): { widgets: PlacedWidget[], top: number } {
  const widgets: PlacedWidget[] = []
  let y = bottom
  for (const name of names) {
    const widget = words[name]
    if (widget !== undefined) {
      if (y < bottom) {
        y -= SPACE_BELOW[name] * size.scale
      }
      y -= widget.height
      widgets.push(placed(widget, besideOf(box, widget.width, side), y))
    }
  }
  return { widgets, top: y }
}

// One under the other. The end is where the next part can begin.
export function stackDown({ size }: Drawing, words: WordWidgets, names: WidgetName[], box: Box, top: number, side: Side = 'left'): { widgets: PlacedWidget[], end: number } {
  const widgets: PlacedWidget[] = []
  let y = top
  for (const name of names) {
    const widget = words[name]
    if (widget !== undefined) {
      widgets.push(placed(widget, besideOf(box, widget.width, side), y))
      y += widget.height + Math.max(30, SPACE_BELOW[name]) * size.scale
    }
  }
  return { widgets, end: y }
}

// The date at the left and the name of Splits at the right, both on one line.
export function dateRow({ size }: Drawing, words: WordWidgets, box: Box, bottom: number): { widgets: PlacedWidget[], top: number } {
  const widgets: PlacedWidget[] = []
  let top = bottom
  if (words.date !== undefined) {
    widgets.push(placed(words.date, box.x, bottom - words.date.height))
    top = bottom - words.date.height - SPACE_ABOVE_ROW * size.scale
  }
  if (words.mark !== undefined) {
    widgets.push(placed(words.mark, box.x + box.width - words.mark.width, bottom - words.mark.height))
    top = bottom - words.mark.height - SPACE_ABOVE_ROW * size.scale
  }
  return { widgets, top }
}

// The words at the bottom left and the drawing above them, for all pictures with a border.
export function wordsBelow(drawing: Drawing, riseShare: number, noteSide: Side = 'left', rules: Partial<WordRules> = {}): PictureLayout {
  const { size } = drawing
  const box = safeBox(drawing)
  const words = wordWidgets(drawing, rules)
  const row = dateRow(drawing, words, box, box.y + box.height)
  const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, row.top)
  const floor = { low: text.top - 48 * size.scale, rise: size.height * riseShare }
  return { floor, widgets: [...artAbove(drawing, words, floor, noteSide), ...row.widgets, ...text.widgets] }
}

// My own words at the top, and the drawing between them and the floor.
export function artAbove(drawing: Drawing, words: WordWidgets, floor: PictureFloor, noteSide: Side): PlacedWidget[] {
  const box = safeBox(drawing)
  const note = stackDown(drawing, words, ['note'], box, box.y, noteSide)
  const top = note.end + (note.widgets.length === 0 ? 0 : 10)
  const art = artWidget(drawing, { ...box, y: top, height: Math.max(80, floor.low - floor.rise - 50 - top) }, floor)
  return art === undefined ? note.widgets : [art, ...note.widgets]
}

// A line that hangs free is no ground, so an athlete stands above it.
export function aboveLine({ low, rise }: PictureFloor): PictureFloor {
  return { low: low - rise - 24, rise: 0 }
}

// Moves a part to its place on a crooked card.
export function onCard(widget: PlacedWidget, card: Box, turn: number): PlacedWidget {
  const middle = { x: card.x + card.width / 2, y: card.y + card.height / 2 }
  const right = widget.x + widget.width / 2 - middle.x
  const down = widget.y + widget.height / 2 - middle.y
  return {
    ...widget,
    turn,
    x: middle.x + right * Math.cos(turn) - down * Math.sin(turn) - widget.width / 2,
    y: middle.y + right * Math.sin(turn) + down * Math.cos(turn) - widget.height / 2
  }
}

// Draws the card itself, with its corner at 0 and 0.
export function drawOnCard({ pen }: Drawing, card: Box, turn: number, draw: () => void) {
  pen.save()
  pen.translate(card.x + card.width / 2, card.y + card.height / 2)
  pen.rotate(turn)
  pen.translate(-card.width / 2, -card.height / 2)
  draw()
  pen.restore()
}
