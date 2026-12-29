<script setup lang="ts">
const { sync, startSync } = useSync()
const { connection } = useConnection()
const starting = ref(false)
const problem = ref('')

async function startImport() {
  starting.value = true
  problem.value = ''
  try {
    await startSync()
  } catch (error) {
    problem.value = errorMessage(error)
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <section
    v-if="sync !== undefined && connection !== undefined"
    class="m-auto w-full max-w-xl space-y-4"
  >
    <template v-if="sync.running">
      <LoadingLane
        text="Importing your history from COROS, newest year first"
        class="rounded-lg bg-elevated px-6 pt-8 pb-6"
      />
      <p class="text-center">
        <span class="figure-hero text-highlighted">{{ formatNumber(sync.activities) }}</span>
        <span class="figure-large"> activities saved</span>
      </p>
      <p class="text-center text-sm text-muted">
        You can close this page. The import goes on, at the latest with the next update.
      </p>
    </template>

    <template v-else-if="connection.state !== 'connected'">
      <h1>Connect COROS to see your training</h1>
      <p>Splits shows your runs, strength sessions and fitness from your COROS account.</p>
      <UButton to="/settings">
        Open Settings
      </UButton>
    </template>

    <template v-else>
      <h1>{{ sync.import_started ? 'The import stopped' : 'Import your history' }}</h1>
      <UAlert
        v-if="sync.last_error !== null"
        :title="sync.last_error"
        color="warning"
        variant="soft"
      />
      <p v-if="sync.import_started">
        {{ formatNumber(sync.activities) }} activities are saved. The import continues where it stopped.
      </p>
      <template v-else>
        <p>Splits will save these from COROS in its own database, and update them every 6 hours:</p>
        <ul class="list-disc space-y-1 pl-5">
          <li>activities: sport, date, distance, time, pace, heart rate and calories</li>
          <li>fitness: VO2 max, threshold, training load, recovery and race predictions</li>
          <li>personal bests, elevation, laps and sets</li>
        </ul>
        <p>It saves places and maps only when you ask for them. You can delete everything in Settings.</p>
      </template>
      <UButton
        :loading="starting"
        @click="startImport"
      >
        {{ sync.import_started ? 'Continue import' : 'Import activities' }}
      </UButton>
      <p
        v-if="problem !== ''"
        class="text-sm text-error"
      >
        {{ problem }}
      </p>
    </template>
  </section>
</template>
