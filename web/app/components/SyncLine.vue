<script setup lang="ts">
const { sync, watchSync, startSync } = useSync()
const { connection } = useConnection()
const toast = useToast()

async function refresh() {
  try {
    await startSync()
  } catch (error) {
    toast.add({ title: 'Not refreshed', description: errorMessage(error), color: 'warning' })
  }
}

onMounted(async () => {
  try {
    await watchSync()
  } catch {
    // The page below already says that the server is away.
  }
})
</script>

<template>
  <div
    v-if="sync !== undefined && connection !== undefined"
    class="flex items-center gap-2 text-sm text-muted xl:flex-col-reverse xl:gap-0.5 xl:text-center xl:text-xs"
  >
    <p class="hidden whitespace-nowrap md:block">
      <template v-if="sync.running">
        Reading<span class="xl:hidden"> from COROS</span>
      </template>
      <template v-else-if="sync.last_success_at !== null">
        <span class="xl:sr-only">Updated </span>{{ formatAgo(sync.last_success_at) }}
      </template>
    </p>
    <UButton
      v-if="connection.state === 'connected'"
      size="sm"
      color="neutral"
      variant="ghost"
      icon="i-lucide-refresh-cw"
      aria-label="Refresh"
      title="Refresh"
      :loading="sync.running"
      @click="refresh"
    />
  </div>
</template>
