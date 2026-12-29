<script setup lang="ts">
const { sync } = useSync()
const { connection } = useConnection()

// Only one notice, for the problem to fix first.
const text = computed(() => {
  if (sync.value === undefined || connection.value === undefined || sync.value.running) {
    return ''
  }
  if (connection.value.state === 'disconnected') {
    return 'COROS is not connected, so this shows only what was saved before. Connect again in Settings.'
  }
  if (connection.value.state === 'reconnect_needed') {
    return 'The COROS login no longer works, so nothing new arrives. Connect again in Settings.'
  }
  if (sync.value.last_error !== null) {
    return sync.value.last_error
  }
  if (sync.value.stale) {
    return 'The figures are more than 12 hours old. Press Refresh to read COROS again.'
  }
  return ''
})
</script>

<template>
  <UAlert
    v-if="text !== ''"
    :title="text"
    color="warning"
    variant="subtle"
    icon="i-lucide-triangle-alert"
  />
</template>
