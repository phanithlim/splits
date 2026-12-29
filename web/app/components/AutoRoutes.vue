<script setup lang="ts">
// COROS gives a file only when I ask for it, so this switch is my standing yes.
const { sync, loadSync } = useSync()
const saving = ref(false)
const problem = ref('')

const text = computed(() => {
  if (sync.value === undefined || sync.value.missing_routes === 0) {
    return 'Every route is saved.'
  }
  const missing = `${plural(sync.value.missing_routes, 'route')} still at COROS.`
  return sync.value.auto_routes ? `${missing} The next ones come with the next update.` : missing
})

async function allow(allowed: boolean) {
  saving.value = true
  problem.value = ''
  try {
    await callApi('POST', '/api/v1/sync/auto-routes', { allowed })
    await loadSync()
  } catch (error) {
    problem.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div
    v-if="sync !== undefined && sync.import_done"
    class="max-w-prose space-y-1"
  >
    <USwitch
      :model-value="sync.auto_routes"
      :loading="saving"
      :disabled="saving"
      label="Get new routes by itself"
      description="Up to 10 files a day, the newest first. COROS allows only some per day."
      @update:model-value="allow"
    />
    <p
      class="pl-11 text-muted"
      role="status"
    >
      {{ text }}
    </p>
    <p
      v-if="problem !== ''"
      class="pl-11 text-error"
      role="alert"
    >
      {{ problem }}
    </p>
  </div>
</template>
