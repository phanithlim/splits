<script setup lang="ts">
const props = defineProps<{ card: StudioCard }>()
const choices = defineModel<StudioChoices>({ required: true })

const TONES: { name: string, value: StudioTone, icon: string }[] = [
  { name: 'Dark', value: 'dark', icon: 'i-lucide-moon' },
  { name: 'Light', value: 'light', icon: 'i-lucide-sun' }
]
const EFFECTS: { name: string, value: StudioEffect, icon: string }[] = [
  { name: 'None', value: 'none', icon: 'i-lucide-ban' },
  { name: 'Lights', value: 'lights', icon: 'i-lucide-lightbulb' },
  { name: 'Snow', value: 'snow', icon: 'i-lucide-snowflake' },
  { name: 'Fireworks', value: 'fireworks', icon: 'i-lucide-party-popper' }
]

const look = computed(() => lookOf(props.card, choices.value))
const isOwn = computed(() => !STUDIO_COLOURS.some(entry => entry.colour === look.value.colour))
const own = computed({
  get: () => look.value.colour,
  set: colour => change({ colour: colour.toLowerCase() })
})
const designs = computed(() => designsFor(props.card))
const isEverywhere = computed(() => designs.value.every((design) => {
  const other = lookOf(props.card, { ...choices.value, design })
  return other.colour === look.value.colour && other.tone === look.value.tone
}))

function change(part: Partial<StudioLook>) {
  choices.value = withLook(choices.value, part)
}

function useEverywhere() {
  const { colour, tone } = look.value
  let next = choices.value
  for (const design of designs.value) {
    next = withLook({ ...next, design }, { colour, tone })
  }
  choices.value = { ...next, design: choices.value.design }
}
</script>

<template>
  <div class="space-y-6">
    <section>
      <div class="mb-2 flex h-7 items-center justify-between gap-4">
        <h2 class="text-sm font-medium">
          Colour
        </h2>
        <!-- Beside the name, so nothing jumps when it comes. -->
        <UButton
          v-if="!isEverywhere"
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-paint-roller"
          @click="useEverywhere"
        >
          Use on every template
        </UButton>
      </div>
      <div
        role="group"
        aria-label="Colour"
        class="grid grid-cols-6 gap-2"
      >
        <button
          v-for="entry in STUDIO_COLOURS"
          :key="entry.colour"
          type="button"
          class="chip"
          :style="{ backgroundColor: entry.colour, color: readableOn(entry.colour) }"
          :aria-label="entry.name"
          :title="entry.name"
          :aria-pressed="look.colour === entry.colour"
          @click="change({ colour: entry.colour })"
        >
          <UIcon
            v-if="look.colour === entry.colour"
            name="i-lucide-check"
            class="size-5"
          />
        </button>
        <UPopover>
          <button
            type="button"
            class="chip"
            :class="{ rainbow: !isOwn }"
            :style="isOwn ? { backgroundColor: look.colour, color: readableOn(look.colour) } : { color: WHITE }"
            aria-label="My own colour"
            title="My own colour"
            :aria-pressed="isOwn"
          >
            <UIcon
              :name="isOwn ? 'i-lucide-check' : 'i-lucide-pipette'"
              class="size-5"
            />
          </button>
          <template #content>
            <div class="space-y-3 p-3">
              <UColorPicker v-model="own" />
              <p class="text-center text-sm tabular-nums">
                {{ look.colour }}
              </p>
            </div>
          </template>
        </UPopover>
      </div>
    </section>
    <section>
      <h2 class="mb-2 text-sm font-medium">
        Background
      </h2>
      <div
        role="group"
        aria-label="Background"
        class="grid grid-cols-2 gap-1 rounded-lg bg-elevated p-1"
      >
        <button
          v-for="tone in TONES"
          :key="tone.value"
          type="button"
          class="flex cursor-pointer items-center justify-center gap-2 rounded-md py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary"
          :class="look.tone === tone.value ? 'bg-default text-highlighted' : 'text-muted hover:text-default'"
          :aria-pressed="look.tone === tone.value"
          @click="change({ tone: tone.value })"
        >
          <UIcon
            :name="tone.icon"
            class="size-4"
          />
          {{ tone.name }}
        </button>
      </div>
    </section>
    <section>
      <h2 class="mb-2 text-sm font-medium">
        Effect
      </h2>
      <div
        role="group"
        aria-label="Effect"
        class="flex flex-wrap gap-2"
      >
        <UButton
          v-for="effect in EFFECTS"
          :key="effect.value"
          size="sm"
          color="neutral"
          :icon="effect.icon"
          :variant="look.effect === effect.value ? 'solid' : 'outline'"
          :aria-pressed="look.effect === effect.value"
          @click="change({ effect: effect.value })"
        >
          {{ effect.name }}
        </UButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.chip {
  display: grid;
  place-items: center;
  height: 2.75rem;
  border-radius: 0.5rem;
  cursor: pointer;
  /* Inside the chip, so a dark one is still seen on a dark page. */
  box-shadow: inset 0 0 0 1px rgb(128 128 128 / 0.3);
}

.chip:hover,
.chip[aria-pressed='true'] {
  outline: 2px solid var(--ui-border-accented);
  outline-offset: 2px;
}

.chip[aria-pressed='true'] {
  outline-color: var(--ui-text-highlighted);
}

.chip:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
}

.rainbow {
  background: linear-gradient(100deg, #d2451e, #f5a623, #1e8a55, #12a5a0, #2a6fc9, #6f4bd1, #dd3f78);
}
</style>
