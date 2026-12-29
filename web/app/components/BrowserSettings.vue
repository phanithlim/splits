<script setup lang="ts">
const COLOURS = [
  { name: 'Light', value: 'light', icon: 'i-lucide-sun' },
  { name: 'Dark', value: 'dark', icon: 'i-lucide-moon' },
  { name: 'Like my system', value: 'system', icon: 'i-lucide-monitor' }
]

const { connection } = useConnection()
const { sync } = useSync()
const colorMode = useColorMode()
const toast = useToast()
const signingOut = ref(false)

async function signOut() {
  signingOut.value = true
  try {
    await callApi('POST', '/api/v1/logout')
    connection.value = undefined
    sync.value = undefined
    await navigateTo('/login')
  } catch (error) {
    signingOut.value = false
    toast.add({ title: 'Could not sign out', description: errorMessage(error), color: 'error' })
  }
}
</script>

<template>
  <div class="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
    <section>
      <h2>Colours</h2>
      <div
        role="group"
        aria-label="Colours"
        class="mt-3 grid grid-cols-3 gap-3 lg:gap-6"
      >
        <button
          v-for="colour in COLOURS"
          :key="colour.value"
          type="button"
          class="group cursor-pointer rounded-lg text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          :class="colorMode.preference === colour.value ? 'font-semibold text-highlighted' : 'text-muted hover:text-default'"
          :aria-pressed="colorMode.preference === colour.value"
          @click="colorMode.preference = colour.value"
        >
          <!-- A small Splits in these colours. -->
          <svg
            viewBox="0 0 120 76"
            class="w-full rounded-lg ring-1"
            :class="colorMode.preference === colour.value ? 'ring-2 ring-primary' : 'ring-accented'"
            aria-hidden="true"
          >
            <rect
              width="120"
              height="76"
              :fill="colour.value === 'dark' ? '#171c1e' : '#ffffff'"
            />
            <path
              v-if="colour.value === 'system'"
              d="M78 0 H120 V76 H42 Z"
              fill="#171c1e"
            />
            <rect
              x="22"
              y="20"
              width="76"
              height="36"
              rx="18"
              fill="none"
              stroke="#8a9a9d"
              stroke-opacity="0.35"
              stroke-width="9"
            />
            <path
              d="M62 56 H80 A18 18 0 0 0 80 20 H46"
              fill="none"
              stroke="#d2451e"
              stroke-width="9"
            />
          </svg>
          <span class="mt-2 flex items-center gap-1.5">
            <UIcon
              :name="colour.icon"
              class="size-4 shrink-0"
            />
            {{ colour.name }}
          </span>
        </button>
      </div>
    </section>

    <section>
      <h2>Signed in</h2>
      <p class="mb-3 text-sm text-muted">
        This browser stays signed in for 30 days.
      </p>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-log-out"
        :loading="signingOut"
        @click="signOut"
      >
        Sign out
      </UButton>
    </section>
  </div>
</template>
