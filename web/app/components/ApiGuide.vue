<script setup lang="ts">
const PATH = '/api/public/stats'
const LANGUAGES = ['curl', 'JavaScript', 'Nuxt']
const VIEWS = ['Your data', 'Fields']

const FIELDS = [
  { name: 'updated_at', text: 'When Splits last read COROS.' },
  { name: 'running', text: 'All runs ever: distance, number, longest, and the first month.' },
  { name: 'personal_bests', text: '1 km, 5 km, 10 km, half marathon and marathon, in seconds.' },
  { name: 'years', text: 'Newest first. Every sport counts in the totals.' },
  { name: 'years.sports', text: 'The sport with the most time is first.' },
  { name: 'years.months', text: 'Runs only. The pace is null in a month without runs.' },
  { name: 'years.week_hours', text: 'One number per 7 days, starting on 1 January.' },
  { name: 'years.climb_m', text: 'Null until every activity of that year has been read.' },
  { name: 'github', text: 'Contributions per day. Null without a GitHub name.' }
]

const url = window.location.origin + PATH

const language = ref('curl')
const view = ref('Your data')
const status = ref(0)
const allowedSite = ref('')
const answer = ref<object>()
const loading = ref(false)
const problem = ref('')

const request = computed(() => {
  if (language.value === 'curl') {
    return `curl ${url}`
  }
  if (language.value === 'JavaScript') {
    return `const response = await fetch('${url}')
if (response.ok) {
  const stats = await response.json()
  console.log(stats.running.distance_km)
}`
  }
  return `const { data: stats } = await useFetch('${url}', {
  server: false
})`
})

// The same request that a portfolio makes, so the answer here is the real one.
async function send() {
  loading.value = true
  problem.value = ''
  try {
    const response = await fetch(PATH)
    status.value = response.status
    const site = response.headers.get('Access-Control-Allow-Origin')
    allowedSite.value = site === null ? '' : site
    answer.value = await response.json()
  } catch {
    problem.value = 'Splits cannot be reached. Check that the server is running.'
  } finally {
    loading.value = false
  }
}

onMounted(send)
</script>

<template>
  <div class="flex flex-col lg:h-full lg:min-h-0">
    <SettingsRow
      icon="i-lucide-link"
      title="Address"
    >
      <template #about>
        <p>No login. It has totals only, never heart rate, places or single activities.</p>
      </template>
      <CodeBlock
        :code="`GET ${url}`"
        :full="url"
      />
      <p class="mt-3 max-w-prose text-pretty">
        <template v-if="allowedSite !== ''">
          In a browser, only <span class="font-semibold text-highlighted">{{ allowedSite }}</span> can read it.
        </template>
        <template v-else>
          No website can read it in a browser yet. Set <code class="font-mono text-xs">PORTFOLIO_ORIGIN</code> to
          the address of your portfolio.
        </template>
        Browsers keep the answer for 15 minutes.
      </p>
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-send"
      title="Request"
    >
      <template #about>
        <p>Copy it into your own page.</p>
      </template>
      <SmallTabs
        v-model="language"
        :names="LANGUAGES"
        label="Language"
      />
      <CodeBlock
        :code="request"
        class="mt-2"
      />
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-braces"
      title="Response"
      class="lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]"
    >
      <template #about>
        <p
          v-if="status > 0"
          class="font-semibold tabular-nums"
          :class="status === 200 ? 'text-success' : 'text-error'"
        >
          Status {{ status }}
        </p>
        <p>Long lists are cut here, and Copy takes all of it.</p>
        <p>Before the first import the status is 503.</p>
      </template>
      <div class="flex flex-col gap-2 lg:h-full">
        <div class="flex items-center justify-between gap-4">
          <SmallTabs
            v-model="view"
            :names="VIEWS"
            label="Response"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-refresh-cw"
            :loading="loading"
            @click="send"
          >
            Send again
          </UButton>
        </div>
        <dl
          v-if="view === 'Fields'"
          class="space-y-2 lg:min-h-0 lg:overflow-y-auto"
        >
          <div
            v-for="field in FIELDS"
            :key="field.name"
            class="grid gap-x-4 sm:grid-cols-[10rem_minmax(0,1fr)]"
          >
            <dt class="font-mono text-xs leading-5 text-highlighted">
              {{ field.name }}
            </dt>
            <dd class="text-muted">
              {{ field.text }}
            </dd>
          </div>
        </dl>
        <UAlert
          v-else-if="problem !== ''"
          :title="problem"
          color="error"
          variant="soft"
        />
        <CodeBlock
          v-else-if="answer !== undefined"
          :code="shortJson(answer)"
          :full="JSON.stringify(answer, null, 2)"
          class="max-h-96 lg:max-h-none lg:flex-1"
        />
      </div>
    </SettingsRow>
  </div>
</template>
