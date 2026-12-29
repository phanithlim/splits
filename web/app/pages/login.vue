<script setup lang="ts">
useHead({ title: 'Sign in - Splits' })
definePageMeta({
  layout: false
})

// The bend of a running track, seen from above. All lanes turn around one point.
const CENTRE = { x: 760, y: 860 }
const INNER = 300
const LANE = 84
const LANES = 6
const RUNNER_LANE = 3
// Degrees from the top of the bend.
const START = -34
const FINISH_MS = 650

const { loadConnection } = useConnection()
const password = ref('')
const message = ref('')
const busy = ref(false)
const finished = ref(false)

async function signIn() {
  busy.value = true
  message.value = ''
  try {
    await callApi('POST', '/api/v1/login', { password: password.value })
    await loadConnection()
    // The runner leaves the page first.
    finished.value = true
    await new Promise(resolve => setTimeout(resolve, FINISH_MS))
    await navigateTo('/')
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="grid min-h-dvh grid-rows-[minmax(12rem,38dvh)_1fr] lg:grid-cols-[minmax(24rem,2fr)_3fr] lg:grid-rows-1">
    <div
      class="relative overflow-hidden bg-track-500 lg:order-2"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 800 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        class="absolute inset-0 size-full"
      >
        <!-- The grass inside the track. -->
        <circle
          :cx="CENTRE.x"
          :cy="CENTRE.y"
          :r="INNER"
          class="fill-track-700"
        />
        <circle
          v-for="lane in LANES + 1"
          :key="lane"
          :cx="CENTRE.x"
          :cy="CENTRE.y"
          :r="INNER + (lane - 1) * LANE"
          pathLength="1"
          stroke="white"
          stroke-width="4"
          class="lane"
          :style="{ animationDelay: `${lane * 60}ms` }"
          :transform="`rotate(180 ${CENTRE.x} ${CENTRE.y})`"
        />
        <g :transform="`rotate(${START} ${CENTRE.x} ${CENTRE.y})`">
          <path
            :d="`M${CENTRE.x} ${CENTRE.y - INNER} V${CENTRE.y - INNER - LANES * LANE}`"
            stroke="white"
            stroke-width="8"
          />
          <text
            v-for="lane in LANES"
            :key="lane"
            :x="CENTRE.x - 26"
            :y="CENTRE.y - INNER - (lane - 0.5) * LANE"
            text-anchor="end"
            dominant-baseline="central"
            class="number"
          >{{ lane }}</text>
        </g>
        <g
          class="runner"
          :class="{ running: busy && !finished, finished }"
          :style="{ transformOrigin: `${CENTRE.x}px ${CENTRE.y}px` }"
        >
          <!-- Leans into the run, and not back with the bend. -->
          <SportFigure
            sport="Outdoor Run"
            :moving="busy"
            :x="CENTRE.x + 14"
            :y="CENTRE.y - INNER - RUNNER_LANE * LANE + 2"
            width="78"
            height="78"
            class="lean text-white"
          />
        </g>
      </svg>
    </div>

    <form
      class="flex w-full max-w-sm flex-col gap-6 justify-self-center px-6 py-10 lg:justify-center lg:px-8"
      @submit.prevent="signIn"
    >
      <div>
        <SplitsMark class="mb-5 size-14" />
        <h1 class="figure-hero text-highlighted">
          Splits
        </h1>
        <p class="mt-1 text-muted">
          Your training, on your own server.
        </p>
      </div>
      <UFormField
        label="Password"
        :error="message === '' ? undefined : message"
      >
        <UInput
          v-model="password"
          type="password"
          size="lg"
          autocomplete="current-password"
          autofocus
          required
          class="w-full"
        />
      </UFormField>
      <UButton
        type="submit"
        size="lg"
        block
        :loading="busy"
      >
        Sign in
      </UButton>
    </form>
  </main>
</template>

<style scoped>
.number {
  font: 700 44px var(--font-display);
  fill: white;
}

/* Waits at the start line, like START in the script. */
.runner {
  transform: rotate(-34deg);
}

.lean {
  transform: rotate(22deg);
  transform-box: fill-box;
  transform-origin: center;
}

@media (prefers-reduced-motion: no-preference) {
  .lane {
    stroke-dasharray: 1;
    animation: paint 1100ms cubic-bezier(0.4, 0, 0.2, 1) backwards;
  }

  .runner {
    transition: transform 500ms cubic-bezier(0.3, 1, 0.4, 1);
  }

  .running {
    transform: rotate(-16deg);
    transition: transform 4s cubic-bezier(0.1, 0.8, 0.3, 1);
  }

  .finished {
    transform: rotate(40deg);
    transition: transform 650ms cubic-bezier(0.5, 0, 0.9, 0.6);
  }
}

@keyframes paint {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
</style>
