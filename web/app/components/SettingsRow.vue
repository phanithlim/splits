<script setup lang="ts">
// One setting: its sign, its name with a few words, and what I can do there.
defineProps<{
  icon: string
  title: string
  isActive?: boolean
  // The way of my data to the next row.
  way?: 'open' | 'closed' | 'moving'
}>()
</script>

<template>
  <section class="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 gap-y-4 pb-10 text-sm last:pb-0 lg:grid-cols-[2.75rem_minmax(0,15rem)_minmax(0,1fr)] lg:gap-x-5">
    <span
      v-if="way !== undefined"
      class="way"
      :class="way"
      aria-hidden="true"
    />
    <span
      class="grid size-11 place-items-center rounded-full"
      :class="isActive ? 'bg-primary/10 text-primary' : 'bg-elevated text-muted'"
      aria-hidden="true"
    >
      <UIcon
        :name="icon"
        class="size-5"
      />
    </span>
    <div class="space-y-1 pt-2.25">
      <h2>{{ title }}</h2>
      <div class="space-y-1 text-pretty text-muted">
        <slot name="about" />
      </div>
    </div>
    <div class="col-start-2 min-w-0 lg:col-start-3 lg:pt-2.25">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.way {
  position: absolute;
  top: 3.25rem;
  bottom: 0.5rem;
  left: 1.375rem;
  width: 3px;
  translate: -50% 0;
  border-radius: 2px;
  background: var(--ui-bg-accented);
}

.open {
  background: color-mix(in oklab, var(--ui-primary) 45%, var(--ui-bg));
}

/* Nothing goes through here now. */
.closed {
  background: repeating-linear-gradient(var(--ui-bg-accented) 0 6px, transparent 6px 12px);
}

/* It moves only while Splits reads COROS. */
.moving {
  background: repeating-linear-gradient(var(--ui-primary) 0 6px, transparent 6px 12px) 0 0 / 100% 12px;
}

@media (prefers-reduced-motion: no-preference) {
  .moving {
    animation: move 500ms linear infinite;
  }
}

@keyframes move {
  to { background-position: 0 12px; }
}
</style>
