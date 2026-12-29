const TOAST_ID = 'studio-file'
// Short, because it stands over the tools on a phone.
const TOAST_MS = 2500

// Sends a picture or a video to other apps, or keeps it on this device.
export function useStudioFile() {
  const toast = useToast()
  const busy = ref(false)
  const canSend = ref(false)
  const canCopy = ref(false)

  // Most computers can only save or copy, a phone can send to other apps.
  onMounted(() => {
    const example = new File([''], 'example.png', { type: PICTURE_TYPE })
    canSend.value = 'canShare' in navigator && navigator.canShare({ files: [example] })
    canCopy.value = 'clipboard' in navigator && 'ClipboardItem' in window
  })

  async function run(action: () => Promise<void>, failed: string) {
    busy.value = true
    try {
      await action()
    } catch (error) {
      // I closed the list of apps myself, or stopped the video.
      const isMyChoice = error instanceof DOMException && error.name === 'AbortError'
      if (!isMyChoice) {
        toast.add({ id: TOAST_ID, title: failed, description: 'Your browser did not allow it. Another browser may.', color: 'error' })
      }
    } finally {
      busy.value = false
    }
  }

  async function sendFile(file: File) {
    await navigator.share({ files: [file] })
  }

  function saveFile(file: File) {
    const address = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = address
    link.download = file.name
    link.click()
    // A large video needs a moment before the browser has it.
    setTimeout(() => URL.revokeObjectURL(address), 60_000)
    toast.add({ id: TOAST_ID, title: `Saved as ${file.name}`, color: 'success', duration: TOAST_MS })
  }

  async function copyPicture(picture: Promise<Blob>) {
    // Safari only allows this when the picture is still a promise.
    await navigator.clipboard.write([new ClipboardItem({ [PICTURE_TYPE]: picture })])
    toast.add({ id: TOAST_ID, title: 'Picture copied', color: 'success', duration: TOAST_MS })
  }

  return { busy, canSend, canCopy, run, sendFile, saveFile, copyPicture }
}
