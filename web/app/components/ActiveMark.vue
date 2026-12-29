<script setup lang="ts">
// The background of the chosen link or button. It slides there when the choice changes.
const props = defineProps<{
  // Anything that changes together with the choice.
  choice: string | number
}>()

interface Place {
  left: number
  top: number
  width: number
  height: number
}

const mark = useTemplateRef('mark')
const place = ref<Place>()
let observer: ResizeObserver | undefined

// Reads the choice from the page itself, so the parent does not have to pass positions.
function measure() {
  if (mark.value === null || mark.value.parentElement === null) {
    return
  }
  const chosen = mark.value.parentElement.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]')
  if (chosen === null || chosen.offsetWidth === 0) {
    place.value = undefined
    return
  }
  place.value = {
    left: chosen.offsetLeft,
    top: chosen.offsetTop,
    width: chosen.offsetWidth,
    height: chosen.offsetHeight
  }
}

watch(() => props.choice, measure, { flush: 'post' })
onMounted(() => {
  measure()
  if (mark.value !== null && mark.value.parentElement !== null) {
    observer = new ResizeObserver(measure)
    observer.observe(mark.value.parentElement)
  }
})
onBeforeUnmount(() => {
  if (observer !== undefined) {
    observer.disconnect()
  }
})
</script>

<template>
  <span
    v-show="place !== undefined"
    ref="mark"
    aria-hidden="true"
    class="mark pointer-events-none absolute top-0 left-0 rounded-md"
    :style="place === undefined ? {} : {
      transform: `translate(${place.left}px, ${place.top}px)`,
      width: `${place.width}px`,
      height: `${place.height}px`
    }"
  />
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .mark {
    transition-property: transform, width, height;
    transition-duration: 280ms;
    transition-timing-function: cubic-bezier(0.3, 1.25, 0.4, 1);
  }
}
</style>
