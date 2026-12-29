<script setup lang="ts">
defineProps<{
  names: string[]
  label: string
}>()

const chosen = defineModel<string>({ required: true })
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="relative flex w-fit gap-0.5"
  >
    <ActiveMark
      :choice="chosen"
      class="bg-elevated"
    />
    <button
      v-for="name in names"
      :key="name"
      type="button"
      class="relative cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-primary"
      :class="name === chosen ? 'text-highlighted' : 'text-muted hover:text-default'"
      :aria-pressed="name === chosen"
      @click="chosen = name"
    >
      {{ name }}
    </button>
  </div>
</template>
