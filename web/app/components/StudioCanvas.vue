<script setup lang="ts">
const props = defineProps<{
  scene: StudioScene
  // In real pixels. The page decides how large it looks.
  pixels: number
  // Also moves once by itself when the picture changes.
  isLively?: boolean
}>()

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const { isReady, lose, restore } = useCanvasReady()
const { isMoving, play, stop } = useStudioPlay((moment) => {
  if (canvas.value !== null) {
    drawPicture(canvas.value, props.scene, props.pixels, moment)
  }
})

watchEffect(() => {
  if (canvas.value !== null && isReady.value && !isMoving.value) {
    drawPicture(canvas.value, props.scene, props.pixels)
  }
}, { flush: 'post' })

watch([isReady, () => props.scene], () => {
  if (props.isLively && isReady.value && !wantsLessMotion()) {
    play(() => props.scene.choices.design, () => lookSeconds(props.scene.choices), false)
  }
})

// A mouse over it shows how it moves. A finger opens it at once.
function look(event: PointerEvent) {
  if (!props.isLively && event.pointerType === 'mouse' && isReady.value && !wantsLessMotion()) {
    play(() => props.scene.choices.design, () => lookSeconds(props.scene.choices), true)
  }
}
</script>

<template>
  <!-- Until it is drawn it is grey, so it does not look like an empty card. -->
  <canvas
    ref="canvas"
    aria-hidden="true"
    :class="{ 'animate-pulse bg-elevated motion-reduce:animate-none': !isReady }"
    @pointerenter="look"
    @pointerleave="isLively ? undefined : stop()"
    @contextlost="lose"
    @contextrestored="restore"
  />
</template>
