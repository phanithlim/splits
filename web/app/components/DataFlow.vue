<script setup lang="ts">
const { connection } = useConnection()
const { sync } = useSync()
const toast = useToast()
const connecting = ref(false)
const dialogOpen = ref(false)
const deletesData = ref(false)

const state = computed(() => connection.value === undefined ? 'disconnected' : connection.value.state)
const isReading = computed(() => sync.value !== undefined && sync.value.running)
const hasData = computed(() => sync.value !== undefined && sync.value.activities > 0)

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
  <section
    v-if="connection !== undefined"
    aria-label="Where my data goes"
  >
    <ol class="grid text-sm lg:grid-cols-3">
      <li class="stop">
        <span
          class="line"
          :class="{ 'border-dashed': state !== 'connected', 'reading': isReading }"
        />
        <span
          class="mark"
          :class="state === 'connected' ? 'border-primary text-primary' : 'border-accented text-muted'"
        >
          <UIcon
            name="i-lucide-watch"
            class="size-5 lg:size-10"
          />
        </span>
        <div class="space-y-3">
          <div>
            <h2 class="lg:figure-large">
              COROS
            </h2>
            <p
              v-if="state === 'connected'"
              class="font-medium"
            >
              Connected
            </p>
            <p
              v-else
              class="font-medium text-highlighted"
            >
              {{ state === 'reconnect_needed' ? 'The login no longer works' : 'Not connected' }}
            </p>
            <p
              v-if="connection.connected_at !== null"
              class="text-muted"
            >
              Since {{ formatDateTime(connection.connected_at) }}
            </p>
            <p class="break-all text-muted">
              {{ connection.server }}
            </p>
          </div>
          <p class="text-pretty">
            Splits only reads. It never changes anything in COROS.
          </p>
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
              variant="outline"
              @click="ask(false)"
            >
              Disconnect
            </UButton>
          </div>
        </div>
      </li>

      <li class="stop">
        <span
          class="line"
          :class="{ 'border-dashed': !hasData }"
        />
        <span
          class="mark"
          :class="hasData ? 'border-primary text-primary' : 'border-accented text-muted'"
        >
          <UIcon
            name="i-lucide-database"
            class="size-5 lg:size-10"
          />
        </span>
        <div class="space-y-3">
          <div v-if="sync !== undefined">
            <h2 class="lg:figure-large">
              Splits
            </h2>
            <p class="font-medium">
              {{ hasData ? `${formatNumber(sync.activities)} activities saved` : 'Nothing saved yet' }}
            </p>
            <p class="text-muted">
              <template v-if="isReading">
                Reading from COROS
              </template>
              <template v-else-if="sync.last_success_at !== null">
                Updated {{ formatAgo(sync.last_success_at) }}{{ state === 'connected' ? ', again every 6 hours' : '' }}
              </template>
            </p>
          </div>
          <p class="text-pretty">
            Your history lives in your own database. Your COROS login is saved there too, encrypted.
          </p>
          <UButton
            v-if="hasData"
            color="neutral"
            variant="outline"
            @click="ask(true)"
          >
            Delete saved data
          </UButton>
        </div>
      </li>

      <li class="stop">
        <span class="mark border-accented text-muted">
          <UIcon
            name="i-lucide-globe"
            class="size-5 lg:size-10"
          />
        </span>
        <div class="space-y-3">
          <div>
            <h2 class="lg:figure-large">
              Portfolio
            </h2>
            <p class="font-medium">
              Public, totals only
            </p>
          </div>
          <p class="text-pretty">
            Shows totals per week, month and year, running pace per month, personal bests with their dates, and
            your GitHub calendar.
          </p>
          <p class="text-pretty text-muted">
            Never gets heart rate, single activities, routes, places, your age or your sex.
          </p>
          <UButton
            to="/settings?tab=api"
            color="neutral"
            variant="outline"
          >
            See the API
          </UButton>
        </div>
      </li>
    </ol>

    <div
      v-if="state !== 'connected'"
      class="mt-6 max-w-prose space-y-2 text-sm"
    >
      <p>
        When you connect, Splits can read your activities, laps and fitness. It saves them only after you press
        Import activities.
      </p>
      <p class="text-muted">
        COROS has no read-only option, so its page may ask for more. Splits blocks everything that writes.
      </p>
    </div>

    <DisconnectDialog
      v-model:open="dialogOpen"
      :deletes-data="deletesData"
    />
  </section>
</template>

<style scoped>
@reference "../assets/css/main.css";

/* Stops from top to bottom on a phone, and from left to right on a wide screen. */
.stop {
  @apply relative flex gap-4 pb-8 last:pb-0 lg:flex-col lg:gap-6 lg:pr-12 lg:pb-0;
}

.mark {
  @apply z-10 grid size-11 shrink-0 place-items-center rounded-full border-2 bg-default lg:size-24;
}

.line {
  @apply absolute top-11 bottom-0 left-5.5 -translate-x-1/2 border-l-2 border-accented;
  @apply lg:top-12 lg:right-0 lg:bottom-auto lg:left-24 lg:translate-x-0 lg:-translate-y-1/2 lg:border-t-2 lg:border-l-0;
}

/* The line moves only while Splits reads COROS. */
.reading {
  border-style: dashed;
  border-color: var(--ui-primary);
  animation: pulse 1.2s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .reading {
    animation: none;
  }
}

@keyframes pulse {
  50% { opacity: 0.3; }
}
</style>
