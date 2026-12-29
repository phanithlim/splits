export const PICTURE_TYPE = 'image/png'

export interface WidgetBox extends Box {
  name: WidgetName
  turn: number
}

export interface DrawnPicture {
  // How far the photo can still move.
  room: Spot
  boxes: WidgetBox[]
}

// The same drawing for the preview, the small templates, the picture and each frame of the video.
export function drawPicture(canvas: HTMLCanvasElement, scene: StudioScene, pixels: number, moment = FINISHED): DrawnPicture {
  const size = sizeOf(scene.choices)
  const zoom = pixels / size.width
  const height = Math.round(size.height * zoom)
  // A new size also empties the canvas, which is slow for each frame.
  if (canvas.width !== pixels || canvas.height !== height) {
    canvas.width = pixels
    canvas.height = height
  }
  const pen = canvas.getContext('2d')
  if (pen === null) {
    return { room: { x: 0, y: 0 }, boxes: [] }
  }
  pen.save()
  pen.setTransform(zoom, 0, 0, zoom, 0, 0)
  pen.clearRect(0, 0, size.width, size.height)
  const design = designOf(scene.choices.design)
  const look = lookOf(scene.card, scene.choices)
  const palette = paletteOf(look.colour)
  const photo = photoOf(scene.choices)
  const colours = design.colours(palette, look.tone, photo !== null)
  const drawing: Drawing = { ...scene, pen, zoom, size, design, look, palette, colours, photo, moment }
  const layout = design.layOut(drawing)
  const room = design.drawBackground(drawing, layout)
  drawEffect(drawing)

  const boxes: WidgetBox[] = []
  for (const widget of layout.widgets) {
    const move = moveOf(scene.choices, widget.name)
    const turn = widget.turn === undefined ? 0 : widget.turn
    const middle = { x: widget.x + widget.width / 2 + move.x, y: widget.y + widget.height / 2 + move.y }
    const width = widget.width * move.scale
    const tall = widget.height * move.scale
    const box = { name: widget.name, x: middle.x - width / 2, y: middle.y - tall / 2, width, height: tall, turn }
    pen.save()
    design.enter(drawing, box, layout)
    pen.translate(middle.x, middle.y)
    pen.rotate(turn)
    pen.scale(move.scale, move.scale)
    widget.draw(-widget.width / 2, -widget.height / 2)
    pen.restore()
    boxes.push(box)
  }
  pen.restore()
  return { room, boxes }
}

export function makePicture(scene: StudioScene): Promise<Blob> {
  const canvas = document.createElement('canvas')
  drawPicture(canvas, scene, sizeOf(scene.choices).width)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error('Your browser could not make the picture.'))
      } else {
        resolve(blob)
      }
    }, PICTURE_TYPE)
  })
}
