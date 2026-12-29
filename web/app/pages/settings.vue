<script setup lang="ts">
interface Result {
  title: string
  color: 'success' | 'warning' | 'error'
}

// Where COROS sent us back from, set by the callback route.
const RESULTS: Record<string, Result> = {
  connected: { title: 'COROS is connected.', color: 'success' },
  denied: { title: 'You cancelled on the COROS page. Nothing was connected.', color: 'warning' },
  expired: { title: 'That COROS login was already used or took too long. Press Connect to start again.', color: 'warning' },
  failed: { title: 'COROS could not finish the login. Try again, or see the server log.', color: 'error' }
}

// The first tab has no name in the address, as COROS comes back to it.
const TABS = [
  { name: 'Connection', value: '', icon: 'i-lucide-watch' },
  { name: 'About you', value: 'you', icon: 'i-lucide-user' },
  { name: 'API', value: 'api', icon: 'i-lucide-braces' },
  { name: 'This browser', value: 'browser', icon: 'i-lucide-monitor' }
]

useHead({ title: 'Settings - Splits' })

const { connection } = useConnection()
const { sync, watchSync } = useSync()
const route = useRoute()
const toast = useToast()

const tab = computed(() => route.query.tab === undefined ? '' : String(route.query.tab))
const result = computed(() => RESULTS[String(route.query.result)])
const isConnected = computed(() => connection.value !== undefined && connection.value.state === 'connected')

onMounted(async () => {
  try {
    await watchSync()
  } catch (error) {
    toast.add({ title: 'Could not read the sync status', description: errorMessage(error), color: 'error' })
  }
})
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-8 lg:h-full lg:pt-6 tall:lg:gap-12 tall:lg:pt-10">
    <!-- One column in the middle of the page, the same for every tab. -->
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-x-10 gap-y-3">
      <h1>Settings</h1>
      <nav
        aria-label="Settings"
        class="relative -mx-4 flex scrollbar-none gap-1 overflow-x-auto px-4 text-sm sm:mx-0 sm:px-0"
      >
        <ActiveMark
          :choice="tab"
          class="bg-elevated"
        />
        <NuxtLink
          v-for="entry in TABS"
          :key="entry.value"
          :to="{ path: '/settings', query: entry.value === '' ? {} : { tab: entry.value } }"
          class="relative flex items-center gap-2 rounded-md px-3 py-1.5 font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :class="entry.value === tab ? 'text-highlighted' : 'text-muted hover:text-default'"
          :aria-current="entry.value === tab ? 'page' : undefined"
        >
          <UIcon
            :name="entry.icon"
            class="size-4 shrink-0 max-sm:hidden"
          />
          {{ entry.name }}
        </NuxtLink>
      </nav>
    </header>

    <ProfileForm v-if="tab === 'you'" />
    <ApiGuide
      v-else-if="tab === 'api'"
      class="lg:flex-1"
    />
    <BrowserSettings v-else-if="tab === 'browser'" />
    <div
      v-else
      class="space-y-8"
    >
      <UAlert
        v-if="result !== undefined"
        :title="result.title"
        :color="result.color"
        variant="soft"
      >
        <template
          v-if="route.query.result === 'connected' && sync !== undefined && !sync.import_started"
          #description
        >
          Next, import your history on the <NuxtLink
            to="/"
            class="underline"
          >Overview page</NuxtLink>.
        </template>
      </UAlert>
      <!-- Without a connection, the rows below already say what to do. -->
      <SyncNotice v-if="isConnected && sync !== undefined && sync.import_started" />
      <DataFlow />
    </div>
  </div>
</template>
