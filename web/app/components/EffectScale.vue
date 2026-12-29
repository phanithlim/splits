<script setup lang="ts">
defineProps<{
  effects: Effect[]
  kind: Kind
}>()

// How much of one step is filled, from 0 to 100.
function filled(effect: Effect, step: number): number {
  return Math.min(1, Math.max(0, effect.value - step)) * 100
}
</script>

<template>
  <dl class="grid grid-cols-[auto_minmax(6rem,1fr)] items-center gap-x-3 gap-y-1.5 text-sm">
    <template
      v-for="effect in effects"
      :key="effect.name"
    >
      <dt class="text-muted">
        {{ effect.name }}
      </dt>
      <dd class="flex items-center gap-3">
        <span
          class="flex flex-1 gap-0.5"
          aria-hidden="true"
        >
          <span
            v-for="(word, step) in EFFECT_STEPS"
            :key="word"
            class="h-2 flex-1 overflow-hidden bg-accented first:rounded-l-full last:rounded-r-full"
          >
            <span
              class="block h-full grow-in"
              :class="KIND_COLOURS[kind]"
              :style="{ width: `${filled(effect, step)}%`, animationDelay: `${step * 90}ms` }"
            />
          </span>
        </span>
        <span class="w-32 whitespace-nowrap">
          <span class="font-semibold text-highlighted">{{ effect.value.toFixed(1) }}</span>
          {{ effect.word.toLowerCase() }}
        </span>
      </dd>
    </template>
  </dl>
</template>
