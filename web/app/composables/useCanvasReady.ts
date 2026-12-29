// A picture needs its fonts first. It is drawn again when the graphics card lost it, like after sleep.
export function useCanvasReady() {
  const hasFonts = ref(false)
  const isLost = ref(false)
  const isReady = computed(() => hasFonts.value && !isLost.value)

  onMounted(async () => {
    await loadStudioFonts()
    hasFonts.value = true
  })

  function lose() {
    isLost.value = true
  }

  function restore() {
    isLost.value = false
  }

  return { isReady, lose, restore }
}
