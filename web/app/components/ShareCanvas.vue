<script setup lang="ts">
const props = defineProps<{
  card: ShareCard
  choices: ShareChoices
  // In real pixels. The page decides how large it looks.
  pixels: number
  movable?: boolean
}>()

const emit = defineEmits<{ move: [photoX: number, photoY: number] }>()

const KEY_STEP = 40

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const hasFonts = ref(false)
// How far the photo can still move, in units of the picture.
let room = { x: 0, y: 0 }
let held: Spot | undefined

const size = computed(() => sizeOf(props.choices))

onMounted(async () => {
  await loadShareFonts()
  hasFonts.value = true
})

watchEffect(() => {
  if (canvas.value !== null && hasFonts.value) {
    room = drawShare(canvas.value, props.card, props.choices, props.pixels)
  }
}, { flush: 'post' })

function movePhoto(x: number, y: number) {
  const photoX = room.x === 0 ? props.choices.photoX : props.choices.photoX - x / room.x
  const photoY = room.y === 0 ? props.choices.photoY : props.choices.photoY - y / room.y
  emit('move', Math.min(1, Math.max(0, photoX)), Math.min(1, Math.max(0, photoY)))
}

function hold(event: PointerEvent) {
  if (props.movable && canvas.value !== null) {
    canvas.value.setPointerCapture(event.pointerId)
    held = { x: event.clientX, y: event.clientY }
  }
}

function drag(event: PointerEvent) {
  if (held === undefined || canvas.value === null) {
    return
  }
  const scale = size.value.width / canvas.value.clientWidth
  movePhoto((event.clientX - held.x) * scale, (event.clientY - held.y) * scale)
  held = { x: event.clientX, y: event.clientY }
}

function release() {
  held = undefined
}
</script>

<template>
  <canvas
    ref="canvas"
    role="img"
    :tabindex="movable ? 0 : undefined"
    :style="{ aspectRatio: `${size.width} / ${size.height}` }"
    :class="{ 'cursor-grab touch-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary active:cursor-grabbing': movable }"
    @pointerdown="hold"
    @pointermove="drag"
    @pointerup="release"
    @pointercancel="release"
    @keydown.left.prevent="movePhoto(-KEY_STEP, 0)"
    @keydown.right.prevent="movePhoto(KEY_STEP, 0)"
    @keydown.up.prevent="movePhoto(0, -KEY_STEP)"
    @keydown.down.prevent="movePhoto(0, KEY_STEP)"
  />
</template>
