<script setup lang="ts">
const props = defineProps<{
  code: string
  // What the copy button takes, when the code on the page is shortened.
  full?: string
}>()

type Shade = 'key' | 'text' | 'number' | 'plain'

const SHADES: Record<Shade, string> = {
  key: 'text-(--ui-text-highlighted)',
  text: 'text-strength',
  number: 'text-run',
  plain: 'text-muted'
}
// A name before a colon, a text in quotes, or a number.
const TOKENS = /("[^"\n]*")(?=:)|("[^"\n]*"|'[^'\n]*')|(?<=[\s[])(\d[\d.]*)\b/g

const toast = useToast()
const copied = ref(false)

const parts = computed(() => {
  const list: { text: string, shade: Shade }[] = []
  let done = 0
  for (const match of props.code.matchAll(TOKENS)) {
    list.push({ text: props.code.slice(done, match.index), shade: 'plain' })
    const [token, key, text] = match
    if (key !== undefined) {
      list.push({ text: token, shade: 'key' })
    } else {
      list.push({ text: token, shade: text === undefined ? 'number' : 'text' })
    }
    done = match.index + token.length
  }
  list.push({ text: props.code.slice(done), shade: 'plain' })
  return list
})

async function copy() {
  try {
    await navigator.clipboard.writeText(props.full === undefined ? props.code : props.full)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    // Browsers allow it only on https and on this computer.
    toast.add({ title: 'Your browser does not allow copying here', color: 'warning' })
  }
}
</script>

<template>
  <div class="relative flex min-h-0 flex-col rounded-md bg-muted">
    <pre
      class="min-h-0 flex-1 overflow-auto p-3 pr-12 font-mono text-xs leading-relaxed"
      tabindex="0"
    ><code><span
      v-for="(part, index) in parts"
      :key="index"
      :class="SHADES[part.shade]"
    >{{ part.text }}</span></code></pre>
    <UButton
      size="xs"
      color="neutral"
      variant="ghost"
      :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
      :aria-label="copied ? 'Copied' : 'Copy'"
      :title="copied ? 'Copied' : 'Copy'"
      class="absolute top-2 right-2 bg-muted"
      @click="copy"
    />
  </div>
</template>
