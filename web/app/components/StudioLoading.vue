<script setup lang="ts">
defineProps<{ problem: string }>()
</script>

<template>
  <div class="grid h-full place-items-center p-6">
    <LoadingLane
      v-if="problem === ''"
      text="Preparing the picture"
    />
    <div
      v-else
      class="space-y-4 text-center"
    >
      <p role="alert">
        {{ problem }}
      </p>
      <UButton
        to="/studio"
        color="neutral"
        variant="soft"
        icon="i-lucide-arrow-left"
      >
        Back to Studio
      </UButton>
    </div>
  </div>
</template>
