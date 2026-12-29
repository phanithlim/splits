<script setup lang="ts">
const props = defineProps<{
  scene: StudioScene
  playing: boolean
}>()

const choices = defineModel<StudioChoices>({ required: true })

const PREVIEW_PIXELS = 720
const KEY_STEP = 12
const SNAP = 14
const SMALLEST = 0.4
const LARGEST = 2.6
const NAMES: Record<WidgetName, string> = {
  effort: 'effort line', art: 'drawing', note: 'own words', title: 'title', amount: 'big number', figures: 'figures', place: 'place', date: 'date', mark: 'Splits name'
}

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { isReady, lose, restore } = useCanvasReady()
const drawn = shallowRef<DrawnPicture>({ room: { x: 0, y: 0 }, boxes: [] })
const selected = ref<WidgetName>()
const isInMiddle = ref(false)
let held: { x: number, y: number, far: number, box: WidgetBox, move: WidgetMove } | undefined
let heldPhoto: Spot | undefined

const size = computed(() => sizeOf(choices.value))
const isSticker = computed(() => choices.value.design === 'sticker')
const hasPhoto = computed(() => photoOf(choices.value) !== null)
// The streets stay under their routes, so those cannot move.
const parts = computed(() => drawn.value.boxes.filter(box => box.name !== 'art' || !hasStreets(choices.value.design)))
const selectedBox = computed(() => parts.value.find(box => box.name === selected.value))
const label = computed(() => {
  const { card } = props.scene
  const amount = chosenAmount(card, choices.value)
  return `Picture of ${card.title}, ${amountText(amount)} ${amount.unit}`
})

const { isMoving, play, stop } = useStudioPlay((moment) => {
  if (canvas.value !== null) {
    drawPicture(canvas.value, props.scene, PREVIEW_PIXELS, moment)
  }
})

watchEffect(() => {
  if (canvas.value !== null && isReady.value && !isMoving.value) {
    drawn.value = drawPicture(canvas.value, props.scene, PREVIEW_PIXELS)
  }
}, { flush: 'post' })

// The Video tool plays without an end.
watch(() => props.playing, (playing) => {
  selected.value = undefined
  if (playing) {
    play(() => choices.value.design, () => choices.value.seconds, true)
  } else {
    stop()
  }
})

// A new template shows once how it moves, and so does a number that is live now.
watch([isReady, () => choices.value.design, () => choices.value.still], () => {
  selected.value = undefined
  if (isReady.value && !props.playing && !wantsLessMotion()) {
    play(() => choices.value.design, () => lookSeconds(choices.value), false)
  }
})

function place(box: WidgetBox) {
  return {
    left: `${(box.x + box.width / 2) / size.value.width * 100}%`,
    top: `${(box.y + box.height / 2) / size.value.height * 100}%`,
    width: `${box.width / size.value.width * 100}%`,
    height: `${box.height / size.value.height * 100}%`,
    rotate: `${box.turn}rad`
  }
}

// From pixels on the page to units of the picture.
function pictureScale(): number {
  return canvas.value === null ? 1 : size.value.width / canvas.value.clientWidth
}

function saveMove(name: WidgetName, move: WidgetMove) {
  choices.value.moves[moveKey(choices.value, name)] = move
}

// The middle of a part always stays on the picture, so nothing gets lost.
function moveBy(box: WidgetBox, move: WidgetMove, x: number, y: number) {
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  let right = Math.min(size.value.width, Math.max(0, middle.x + x)) - middle.x
  const down = Math.min(size.value.height, Math.max(0, middle.y + y)) - middle.y
  isInMiddle.value = held !== undefined && Math.abs(middle.x + right - size.value.width / 2) < SNAP
  if (isInMiddle.value) {
    right = size.value.width / 2 - middle.x
  }
  saveMove(box.name, { ...move, x: move.x + right, y: move.y + down })
}

function resize(box: WidgetBox, move: WidgetMove, factor: number) {
  saveMove(box.name, { ...move, scale: Math.min(LARGEST, Math.max(SMALLEST, move.scale * factor)) })
}

function farFromMiddle(event: PointerEvent, box: WidgetBox): number {
  if (canvas.value === null) {
    return 1
  }
  const edge = canvas.value.getBoundingClientRect()
  const x = (event.clientX - edge.left) * pictureScale() - box.x - box.width / 2
  const y = (event.clientY - edge.top) * pictureScale() - box.y - box.height / 2
  return Math.max(1, Math.hypot(x, y))
}

function hold(event: PointerEvent, box: WidgetBox) {
  const element = event.currentTarget as HTMLElement
  element.setPointerCapture(event.pointerId)
  selected.value = box.name
  held = { x: event.clientX, y: event.clientY, far: farFromMiddle(event, box), box, move: moveOf(choices.value, box.name) }
}

function drag(event: PointerEvent) {
  if (held !== undefined) {
    moveBy(held.box, held.move, (event.clientX - held.x) * pictureScale(), (event.clientY - held.y) * pictureScale())
  }
}

function dragCorner(event: PointerEvent) {
  if (held !== undefined) {
    resize(held.box, held.move, farFromMiddle(event, held.box) / held.far)
  }
}

function release() {
  held = undefined
  heldPhoto = undefined
  isInMiddle.value = false
}

function pressKey(event: KeyboardEvent, box: WidgetBox) {
  const move = moveOf(choices.value, box.name)
  const steps: Record<string, [x: number, y: number]> = {
    ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0], ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP]
  }
  const step = steps[event.key]
  if (step !== undefined) {
    moveBy(box, move, step[0], step[1])
  } else if (event.key === '+' || event.key === '=') {
    resize(box, move, 1.08)
  } else if (event.key === '-') {
    resize(box, move, 1 / 1.08)
  } else {
    return
  }
  event.preventDefault()
}

function movePhoto(x: number, y: number) {
  const { room } = drawn.value
  const part = (now: number, by: number, free: number) => free === 0 ? now : Math.min(1, Math.max(0, now - by / free))
  choices.value.photoX = part(choices.value.photoX, x, room.x)
  choices.value.photoY = part(choices.value.photoY, y, room.y)
}

function holdPhoto(event: PointerEvent) {
  selected.value = undefined
  if (!props.playing) {
    stop()
  }
  if (hasPhoto.value && canvas.value !== null && !props.playing) {
    canvas.value.setPointerCapture(event.pointerId)
    heldPhoto = { x: event.clientX, y: event.clientY }
  }
}

function dragPhoto(event: PointerEvent) {
  if (heldPhoto !== undefined) {
    movePhoto((event.clientX - heldPhoto.x) * pictureScale(), (event.clientY - heldPhoto.y) * pictureScale())
    heldPhoto = { x: event.clientX, y: event.clientY }
  }
}
</script>

<template>
  <div class="stage grid min-h-0 place-items-center">
    <div
      class="relative"
      :style="{ width: `min(100cqw, ${size.width / size.height * 100}cqh)`, aspectRatio: `${size.width} / ${size.height}` }"
    >
      <canvas
        ref="canvas"
        role="img"
        :aria-label="label"
        class="block size-full rounded-lg"
        :class="{ 'see-through': isSticker, 'cursor-move touch-none': hasPhoto && !playing }"
        @pointerdown="holdPhoto"
        @pointermove="dragPhoto"
        @pointerup="release"
        @pointercancel="release"
        @contextlost="lose"
        @contextrestored="restore"
      />
      <template v-if="!isMoving">
        <button
          v-for="box in parts"
          :key="box.name"
          type="button"
          class="absolute min-h-8 min-w-8 -translate-1/2 cursor-move touch-none rounded-sm outline-offset-4 hover:outline hover:outline-white/60 focus-visible:outline-2 focus-visible:outline-primary"
          :class="{ 'outline-2 outline-white': selected === box.name }"
          :style="place(box)"
          :aria-label="`Move the ${NAMES[box.name]} with the arrow keys, change its size with plus and minus`"
          @pointerdown="hold($event, box)"
          @pointermove="drag"
          @pointerup="release"
          @pointercancel="release"
          @focus="selected = box.name"
          @keydown="pressKey($event, box)"
        />
        <!-- Pull the corner to make a part larger or smaller. -->
        <span
          v-if="selectedBox !== undefined"
          class="pointer-events-none absolute min-h-8 min-w-8 -translate-1/2"
          :style="place(selectedBox)"
        >
          <span
            class="pointer-events-auto absolute -right-4 -bottom-4 grid size-7 cursor-nwse-resize touch-none place-items-center rounded-full bg-white text-black shadow-md"
            @pointerdown="hold($event, selectedBox)"
            @pointermove="dragCorner"
            @pointerup="release"
            @pointercancel="release"
          >
            <UIcon
              name="i-lucide-move-diagonal-2"
              class="size-4"
            />
          </span>
        </span>
        <span
          v-if="isInMiddle"
          class="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/80"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.stage {
  container-type: size;
}
</style>
