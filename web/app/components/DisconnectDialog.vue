<script setup lang="ts">
const props = defineProps<{
  // Deletes the saved training data too, without asking again.
  deletesData: boolean
}>()

const open = defineModel<boolean>('open', { required: true })

const DELETE_TEXT = 'Every activity and fitness figure is deleted from Splits. Nothing changes in COROS.'

const { connection, loadConnection } = useConnection()
const { watchSync } = useSync()
const toast = useToast()
const alsoDelete = ref(false)
const busy = ref(false)

watch(open, () => {
  alsoDelete.value = props.deletesData
})

const description = computed(() => {
  if (!props.deletesData) {
    return 'Splits deletes its COROS login. You can connect again at any time.'
  }
  if (connection.value !== undefined && connection.value.state !== 'disconnected') {
    return `${DELETE_TEXT} This also disconnects COROS, because the next update would bring everything back.`
  }
  return DELETE_TEXT
})

async function disconnect() {
  busy.value = true
  try {
    const body = { delete_data: alsoDelete.value }
    const answer = await callApi<{ revoked: boolean }>('POST', '/api/v1/coros/disconnect', body)
    open.value = false
    await loadConnection()
    await watchSync()
    await navigateTo('/settings')
    if (answer.revoked) {
      toast.add({ title: alsoDelete.value ? 'Saved data is deleted' : 'COROS is disconnected', color: 'success' })
    } else {
      toast.add({
        title: 'Login deleted here',
        description: 'COROS did not confirm it. Remove Splits in your COROS account too.',
        color: 'warning'
      })
    }
  } catch (error) {
    toast.add({ title: 'Could not disconnect', description: errorMessage(error), color: 'error' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="deletesData ? 'Delete saved training data?' : 'Disconnect COROS?'"
    :description="description"
  >
    <template
      v-if="!deletesData"
      #body
    >
      <UCheckbox
        v-model="alsoDelete"
        label="Also delete my saved training data"
        :description="DELETE_TEXT"
      />
    </template>
    <template #footer>
      <UButton
        color="error"
        :loading="busy"
        @click="disconnect"
      >
        {{ alsoDelete ? 'Delete data' : 'Disconnect' }}
      </UButton>
      <UButton
        color="neutral"
        variant="ghost"
        @click="open = false"
      >
        Cancel
      </UButton>
    </template>
  </UModal>
</template>
