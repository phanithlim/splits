export type StudioSize = 'story' | 'tiktok' | 'post' | 'square'
export type WidgetName = 'effort' | 'art' | 'note' | 'title' | 'amount' | 'figures' | 'place' | 'date' | 'mark'

// How far I moved a part of the picture from its own place, and how large I made it.
export interface WidgetMove {
  x: number
  y: number
  scale: number
}

// What I chose for the picture.
export interface StudioChoices {
  design: DesignName
  size: StudioSize
  // Only what I changed. Each template keeps its own look.
  looks: Partial<Record<DesignName, Partial<StudioLook>>>
  title: string
  place: string
  // Null until I write something, so an event can greet by itself.
  note: string | null
  // The name of the big number.
  amount: string
  figures: string[]
  // The names of what does not change on the way of the video.
  still: string[]
  hidden: WidgetName[]
  // Each template keeps its own places, so a look at another one changes nothing.
  moves: Record<string, WidgetMove>
  photo: ImageBitmap | null
  // Which part of the photo is seen, from 0 to 1.
  photoX: number
  photoY: number
  // How long the video is.
  seconds: number
}

export interface PictureSize {
  name: string
  // Where I can post it.
  use: string
  width: number
  height: number
  // An app puts its own buttons and words over the edges.
  top: number
  bottom: number
  side: number
  // Of the text.
  scale: number
}

export const MOST_FIGURES = 3
export const STUDIO_SIZES: Record<StudioSize, PictureSize> = {
  story: { name: 'Story', use: 'stories on Instagram and Facebook', width: 1080, height: 1920, top: 230, bottom: 270, side: 84, scale: 1.08 },
  tiktok: { name: 'TikTok', use: 'TikTok and Reels, clear of their buttons', width: 1080, height: 1920, top: 200, bottom: 380, side: 124, scale: 0.98 },
  post: { name: 'Post', use: 'posts on Instagram and Facebook', width: 1080, height: 1350, top: 90, bottom: 80, side: 84, scale: 0.92 },
  square: { name: 'Square', use: 'a post anywhere', width: 1080, height: 1080, top: 70, bottom: 70, side: 84, scale: 0.76 }
}
const NOT_MOVED: WidgetMove = { x: 0, y: 0, scale: 1 }

export function sizeOf(choices: StudioChoices): PictureSize {
  const { size } = designOf(choices.design)
  return size === null ? STUDIO_SIZES[choices.size] : size
}

export function lookOf(card: StudioCard, choices: StudioChoices): StudioLook {
  const [drawing] = drawingsOf(card, choices.design)
  return {
    ...designOf(choices.design).look,
    drawing: drawing === undefined ? 'none' : drawing,
    ...choices.looks[choices.design]
  }
}

export function withLook(choices: StudioChoices, change: Partial<StudioLook>): StudioChoices {
  return { ...choices, looks: { ...choices.looks, [choices.design]: { ...choices.looks[choices.design], ...change } } }
}

export function noteOf(card: StudioCard, choices: StudioChoices): string {
  return choices.note === null ? designOf(choices.design).greeting(card) : choices.note
}

export function photoOf(choices: StudioChoices): ImageBitmap | null {
  return designOf(choices.design).takesPhoto ? choices.photo : null
}

export function moveKey(choices: StudioChoices, name: WidgetName): string {
  return `${choices.design}-${name}`
}

export function moveOf(choices: StudioChoices, name: WidgetName): WidgetMove {
  const move = choices.moves[moveKey(choices, name)]
  return move === undefined ? NOT_MOVED : move
}

export function chosenAmount(card: StudioCard, choices: StudioChoices): StudioAmount {
  const amount = card.amounts.find(candidate => candidate.name === choices.amount)
  return amount === undefined ? card.amounts[0] : amount
}

// The big number is not repeated as a small one.
export function smallFigures(card: StudioCard, amount: string): StudioFigure[] {
  return card.figures.filter(figure => figure.name !== amount)
}

export function firstChoices(card: StudioCard, design: DesignName): StudioChoices {
  const amount = card.amounts[0].name
  return {
    design,
    size: 'story',
    looks: {},
    title: card.title,
    place: '',
    note: null,
    amount,
    figures: smallFigures(card, amount).slice(0, MOST_FIGURES).map(figure => figure.name),
    still: [],
    hidden: [],
    moves: {},
    photo: null,
    photoX: 0.5,
    photoY: 0.5,
    seconds: USUAL_SECONDS
  }
}
