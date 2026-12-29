<script setup lang="ts">
// A choice that is a picture with its name under it.
defineProps<{
  name: string
  isChosen: boolean
}>()
defineEmits<{ choose: [] }>()
</script>

<template>
  <button
    type="button"
    class="flex cursor-pointer flex-col items-center gap-3 rounded-lg p-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-4"
    :class="isChosen ? 'bg-primary/10 font-semibold text-highlighted' : 'bg-muted text-muted hover:bg-elevated hover:text-default'"
    :aria-pressed="isChosen"
    @click="$emit('choose')"
  >
    <slot />
    <span class="flex items-center gap-1.5">
      <UIcon
        v-if="isChosen"
        name="i-lucide-check"
        class="size-4 shrink-0 text-primary"
      />
      {{ name }}
    </span>
  </button>
</template>
