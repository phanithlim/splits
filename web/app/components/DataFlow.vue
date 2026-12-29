<script setup lang="ts">
// The way of my data, from the watch to the portfolio.
const PUBLIC = ['Totals per week, month and year', 'Running pace per month', 'Personal bests', 'GitHub calendar']
const PRIVATE = ['Heart rate', 'Single activities', 'Routes and places', 'Your age and sex']

const { connection } = useConnection()
const { sync } = useSync()
const toast = useToast()
const connecting = ref(false)
const dialogOpen = ref(false)
const deletesData = ref(false)

const state = computed(() => connection.value === undefined ? 'disconnected' : connection.value.state)
const isReading = computed(() => sync.value !== undefined && sync.value.running)
const hasData = computed(() => sync.value !== undefined && sync.value.activities > 0)
const wayFromCoros = computed(() => {
  if (isReading.value) {
    return 'moving'
  }
  return state.value === 'connected' ? 'open' : 'closed'
})

async function connect() {
  connecting.value = true
  try {
    const answer = await callApi<{ authorize_url: string }>('POST', '/api/v1/coros/connect')
    await navigateTo(answer.authorize_url, { external: true })
  } catch (error) {
    connecting.value = false
    toast.add({ title: 'Could not start the COROS login', description: errorMessage(error), color: 'error' })
  }
}

function ask(deleteToo: boolean) {
  deletesData.value = deleteToo
  dialogOpen.value = true
}
</script>

<template>
  <div v-if="connection !== undefined">
    <SettingsRow
      icon="i-lucide-watch"
      title="COROS"
      :is-active="state === 'connected'"
      :way="wayFromCoros"
    >
      <template #about>
        <p
          v-if="state === 'connected'"
          class="font-medium text-primary"
        >
          Connected
        </p>
        <p
          v-else
          class="font-medium text-highlighted"
        >
          {{ state === 'reconnect_needed' ? 'The login no longer works' : 'Not connected' }}
        </p>
        <p v-if="connection.connected_at !== null">
          Since {{ formatDateTime(connection.connected_at) }}
        </p>
        <p class="break-all">
          {{ connection.server }}
        </p>
      </template>
      <div class="space-y-4">
        <p class="max-w-prose text-pretty">
          Splits only reads. It never changes anything in COROS.
        </p>
        <div
          v-if="state !== 'connected'"
          class="max-w-prose space-y-2 text-pretty text-muted"
        >
          <p>
            When you connect, Splits can read your activities, laps and fitness. It saves them only after you press
            Import activities.
          </p>
          <p>
            COROS has no read-only option, so its page may ask for more. Splits blocks everything that writes.
          </p>
        </div>
        <AutoRoutes v-if="state === 'connected'" />
        <div class="flex flex-wrap gap-2">
          <UButton
            v-if="state !== 'connected'"
            :loading="connecting"
            @click="connect"
          >
            {{ state === 'reconnect_needed' ? 'Connect again' : 'Connect COROS' }}
          </UButton>
          <UButton
            v-if="state !== 'disconnected'"
            color="neutral"
            variant="soft"
            @click="ask(false)"
          >
            Disconnect
          </UButton>
        </div>
      </div>
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-database"
      title="Splits"
      :is-active="hasData"
      :way="hasData ? 'open' : 'closed'"
    >
      <template #about>
        <template v-if="sync !== undefined">
          <p class="font-medium text-highlighted">
            {{ hasData ? `${formatNumber(sync.activities)} activities saved` : 'Nothing saved yet' }}
          </p>
          <p v-if="isReading">
            Reading from COROS
          </p>
          <p v-else-if="sync.last_success_at !== null">
            Updated {{ formatAgo(sync.last_success_at) }}{{ state === 'connected' ? ', again every 6 hours' : '' }}
          </p>
        </template>
      </template>
      <div class="space-y-4">
        <p class="max-w-prose text-pretty">
          Your history lives in your own database. Your COROS login is saved there too, encrypted.
        </p>
        <UButton
          v-if="hasData"
          color="neutral"
          variant="soft"
          @click="ask(true)"
        >
          Delete saved data
        </UButton>
      </div>
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-globe"
      title="Portfolio"
    >
      <template #about>
        <p class="font-medium text-highlighted">
          Public, totals only
        </p>
      </template>
      <div class="space-y-4">
        <div class="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <div>
            <h3 class="font-medium text-highlighted">
              It shows
            </h3>
            <ul class="mt-1.5 space-y-1">
              <li
                v-for="name in PUBLIC"
                :key="name"
                class="flex items-center gap-2"
              >
                <UIcon
                  name="i-lucide-check"
                  class="size-4 shrink-0 text-primary"
                />
                {{ name }}
              </li>
            </ul>
          </div>
          <div>
            <h3 class="font-medium text-highlighted">
              It never gets
            </h3>
            <ul class="mt-1.5 space-y-1 text-muted">
              <li
                v-for="name in PRIVATE"
                :key="name"
                class="flex items-center gap-2"
              >
                <UIcon
                  name="i-lucide-x"
                  class="size-4 shrink-0"
                />
                {{ name }}
              </li>
            </ul>
          </div>
        </div>
        <UButton
          to="/settings?tab=api"
          color="neutral"
          variant="soft"
        >
          See the API
        </UButton>
      </div>
    </SettingsRow>

    <DisconnectDialog
      v-model:open="dialogOpen"
      :deletes-data="deletesData"
    />
  </div>
</template>
