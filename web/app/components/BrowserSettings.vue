<script setup lang="ts">
const COLOURS = [
  { name: 'Light', value: 'light' },
  { name: 'Dark', value: 'dark' },
  { name: 'Device', value: 'system' }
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
  <div>
    <SettingsRow
      icon="i-lucide-palette"
      title="Colours"
    >
      <template #about>
        <p>Only in this browser.</p>
      </template>
      <div
        role="group"
        aria-label="Colours"
        class="grid grid-cols-3 gap-3"
      >
        <PictureChoice
          v-for="colour in COLOURS"
          :key="colour.value"
          :name="colour.name"
          :is-chosen="colorMode.preference === colour.value"
          @choose="colorMode.preference = colour.value"
        >
          <!-- A small Splits in these colours. -->
          <svg
            viewBox="0 0 120 76"
            class="w-full rounded-md"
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
        </PictureChoice>
      </div>
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-key-round"
      title="Signed in"
    >
      <template #about>
        <p>This browser stays signed in for 30 days.</p>
      </template>
      <UButton
        color="neutral"
        variant="soft"
        icon="i-lucide-log-out"
        :loading="signingOut"
        @click="signOut"
      >
        Sign out
      </UButton>
    </SettingsRow>
  </div>
</template>
