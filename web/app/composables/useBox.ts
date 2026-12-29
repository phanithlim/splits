// The drawings are made in real pixels, so they follow the size of their box.
export function useBox(name: string) {
  const element = useTemplateRef<HTMLElement>(name)
  const width = ref(0)
  const height = ref(0)
  let observer: ResizeObserver | undefined

  onMounted(() => {
    if (element.value === null) {
      return
    }
    observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        width.value = entry.contentRect.width
        height.value = entry.contentRect.height
      }
    })
    observer.observe(element.value)
  })
  onBeforeUnmount(() => {
    if (observer !== undefined) {
      observer.disconnect()
    }
  })

  return { width, height }
}
