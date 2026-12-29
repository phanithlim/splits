<script setup lang="ts">
// The strength page in grey while COROS answers: a scanner reads the body, and the blocks go up and down.
const ROWS = [
  { name: 'w-28', blocks: [{ wide: 13, high: 20 }, { wide: 13, high: 20 }, { wide: 9, high: 34 }, { wide: 7, high: 48 }] },
  { name: 'w-20', blocks: [{ wide: 10, high: 30 }, { wide: 10, high: 30 }, { wide: 8, high: 42 }] },
  { name: 'w-32', blocks: [{ wide: 15, high: 16 }, { wide: 12, high: 28 }, { wide: 12, high: 28 }, { wide: 8, high: 40 }, { wide: 6, high: 52 }] },
  { name: 'w-24', blocks: [{ wide: 12, high: 24 }, { wide: 10, high: 38 }, { wide: 10, high: 38 }] }
]

const { profile, loadProfile } = useProfile()
const sex = computed(() => profile.value === undefined ? null : profile.value.sex)

onMounted(async () => {
  try {
    await loadProfile()
  } catch (error) {
    // The male drawing is shown when the profile cannot be read.
    console.error(error)
  }
})
</script>

<template>
  <div class="waiting grid grid-cols-1 gap-8 lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
    <section class="flex flex-col gap-3 lg:min-h-0">
      <h2>Muscles</h2>
      <div class="relative flex h-96 flex-col lg:h-auto lg:min-h-0 lg:flex-1">
        <BodyDrawing
          :sex="sex"
          :work="[]"
          class="min-h-0 flex-1"
        />
        <span
          class="scanner absolute inset-x-[8%] h-0.5 rounded-full bg-strength"
          aria-hidden="true"
        />
      </div>
    </section>
    <section class="flex flex-col lg:min-h-0">
      <div class="flex items-baseline justify-between gap-4">
        <h2>Exercises</h2>
        <p
          role="status"
          class="text-sm text-muted"
        >
          Reading your sets from COROS
        </p>
      </div>
      <ul
        class="mt-2"
        aria-hidden="true"
      >
        <li
          v-for="(row, index) in ROWS"
          :key="index"
          class="grid grid-cols-1 gap-x-4 gap-y-3 border-b border-default py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        >
          <span class="space-y-2 self-center">
            <span
              class="block h-4 rounded-sm bg-accented"
              :class="row.name"
            />
            <span class="block h-3 w-40 max-w-full rounded-sm bg-elevated" />
          </span>
          <span class="flex h-14 items-end gap-1">
            <span
              v-for="(block, place) in row.blocks"
              :key="place"
              class="wave rounded-xs bg-strength"
              :style="{ width: `${block.wide * 0.45}rem`, height: `${block.high}px`, animationDelay: `${index * 130 + place * 110}ms` }"
            />
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.wave {
  opacity: 0.35;
  transform-origin: bottom;
}

.scanner {
  top: 50%;
  box-shadow: 0 0 16px 3px color-mix(in oklab, var(--strength) 60%, transparent);
}

/* A fast answer never shows it. */
.waiting {
  animation: appear 200ms 200ms backwards;
}

@media (prefers-reduced-motion: no-preference) {
  .wave {
    animation: lift 1300ms ease-in-out infinite alternate;
  }

  .scanner {
    animation: scan 1900ms ease-in-out infinite alternate;
  }
}

@keyframes lift {
  from {
    transform: scaleY(0.25);
    opacity: 0.15;
  }

  to {
    transform: scaleY(1);
    opacity: 0.6;
  }
}

@keyframes scan {
  from { top: 2%; }
  to { top: 94%; }
}

@keyframes appear {
  from { opacity: 0; }
}
</style>
