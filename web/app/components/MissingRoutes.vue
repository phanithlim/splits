<script setup lang="ts">
// Asks for the routes that are still at COROS, and says why when it cannot.
defineProps<{
  missing: number
  reading: string
  problem: string
}>()
defineEmits<{ read: [] }>()
</script>

<template>
  <div class="rounded-lg bg-primary/10 p-3 text-sm">
    <div class="flex items-center gap-3">
      <UIcon
        name="i-lucide-route"
        class="size-6 shrink-0 text-primary"
      />
      <p
        role="status"
        class="min-w-0 flex-1 text-highlighted"
      >
        {{ reading === '' ? `${plural(missing, 'route')} still at COROS` : reading }}
      </p>
      <UButton
        size="sm"
        :loading="reading !== ''"
        @click="$emit('read')"
      >
        {{ missing === 1 ? 'Add it' : 'Add them' }}
      </UButton>
    </div>
    <p
      v-if="problem !== ''"
      role="alert"
      class="mt-2 text-error"
    >
      {{ problem }}
    </p>
  </div>
</template>
