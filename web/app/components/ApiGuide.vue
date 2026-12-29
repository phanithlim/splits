<script setup lang="ts">
const PATH = '/api/public/stats'
const LANGUAGES = ['curl', 'JavaScript', 'Nuxt']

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

const language = ref(0)
const status = ref(0)
const allowedSite = ref('')
const answer = ref<object>()
const loading = ref(false)
const problem = ref('')

const request = computed(() => {
  if (language.value === 0) {
    return `curl ${url}`
  }
  if (language.value === 1) {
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
  <div class="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-6 text-sm lg:h-full lg:min-h-0 lg:grid-cols-2">
    <div class="space-y-6 lg:min-h-0 lg:scroll-panel">
      <section>
        <h2>Address</h2>
        <CodeBlock
          :code="`GET ${url}`"
          :full="url"
          class="mt-2"
        />
        <ul class="mt-3 space-y-1.5">
          <li class="flex gap-2">
            <UIcon
              name="i-lucide-lock-open"
              class="mt-0.5 size-4 shrink-0 text-muted"
            />
            No login. It has totals only, never heart rate, places or single activities.
          </li>
          <li class="flex gap-2">
            <UIcon
              name="i-lucide-globe"
              class="mt-0.5 size-4 shrink-0 text-muted"
            />
            <span v-if="allowedSite !== ''">
              In a browser, only <span class="font-semibold text-highlighted">{{ allowedSite }}</span> can read it.
            </span>
            <span v-else>
              No website can read it in a browser yet. Set <code class="font-mono text-xs">PORTFOLIO_ORIGIN</code> to
              the address of your portfolio.
            </span>
          </li>
          <li class="flex gap-2">
            <UIcon
              name="i-lucide-clock"
              class="mt-0.5 size-4 shrink-0 text-muted"
            />
            Browsers keep the answer for 15 minutes.
          </li>
        </ul>
      </section>

      <section>
        <div class="flex items-center justify-between gap-4">
          <h2>Request</h2>
          <div
            role="group"
            aria-label="Language"
            class="relative flex gap-0.5"
          >
            <ActiveMark
              :choice="language"
              class="bg-elevated"
            />
            <button
              v-for="(name, index) in LANGUAGES"
              :key="name"
              type="button"
              class="relative cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-primary"
              :class="index === language ? 'text-highlighted' : 'text-muted hover:text-default'"
              :aria-pressed="index === language"
              @click="language = index"
            >
              {{ name }}
            </button>
          </div>
        </div>
        <CodeBlock
          :code="request"
          class="mt-2"
        />
      </section>

      <section>
        <h2>Fields</h2>
        <dl class="mt-1">
          <div
            v-for="field in FIELDS"
            :key="field.name"
            class="grid gap-x-4 border-b border-default py-1.5 last:border-0 sm:grid-cols-[10rem_minmax(0,1fr)]"
          >
            <dt class="font-mono text-xs leading-5 text-highlighted">
              {{ field.name }}
            </dt>
            <dd class="text-muted">
              {{ field.text }}
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <section class="flex flex-col lg:min-h-0">
      <div class="flex items-center justify-between gap-4">
        <h2 class="flex items-baseline gap-2">
          Response
          <span
            v-if="status > 0"
            class="font-sans text-sm font-semibold tabular-nums"
            :class="status === 200 ? 'text-success' : 'text-error'"
          >{{ status }}</span>
        </h2>
        <UButton
          size="xs"
          color="neutral"
          variant="soft"
          icon="i-lucide-play"
          :loading="loading"
          @click="send"
        >
          Send again
        </UButton>
      </div>
      <UAlert
        v-if="problem !== ''"
        :title="problem"
        color="error"
        variant="subtle"
        class="mt-2"
      />
      <CodeBlock
        v-else-if="answer !== undefined"
        :code="shortJson(answer)"
        :full="JSON.stringify(answer, null, 2)"
        class="mt-2 max-h-120 lg:max-h-none lg:flex-1"
      />
      <p class="mt-2 text-xs text-muted">
        This is your live data. Long lists are cut here, and Copy takes all of it. Before the first import the status is 503.
      </p>
    </section>
  </div>
</template>
