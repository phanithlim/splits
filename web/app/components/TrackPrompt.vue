<script setup lang="ts">
// Asks before the file is read, because COROS gives only some files per day.
defineProps<{
  sport: string
  // Without places there are only charts to show.
  hasRoute: boolean
  // What the button says.
  action: string
  loading: boolean
  problem: string
}>()

const emit = defineEmits<{ read: [] }>()

const { sync } = useSync()
// Only for those who have not found the switch.
const canAllow = computed(() => sync.value !== undefined && !sync.value.auto_routes)
</script>

<template>
  <div class="relative grid place-items-center overflow-hidden rounded-lg bg-elevated p-5">
    <HeightLines v-if="hasRoute" />
    <svg
      v-else
      viewBox="0 0 600 200"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      class="absolute inset-0 size-full stroke-(--ui-border-accented)"
    >
      <path
        d="M0 150 L40 132 L70 140 L110 96 L150 108 L190 70 L230 86 L270 60 L300 104 L340 128 L370 92 L410 66 L450 78 L490 48 L530 72 L570 110 L600 124"
        vector-effect="non-scaling-stroke"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </svg>
    <LoadingLane
      v-if="loading"
      :sport="sport"
      text="Downloading the file from COROS"
      class="relative rounded-lg bg-default px-8 py-5"
    />
    <div
      v-else
      class="relative max-w-sm space-y-3 rounded-lg bg-default p-5 text-sm"
    >
      <UButton
        :icon="hasRoute ? 'i-lucide-map' : 'i-lucide-activity'"
        @click="emit('read')"
      >
        {{ action }}
      </UButton>
      <p class="text-muted">
        Splits downloads the file from COROS once and keeps it. COROS allows a limited number per day.
        <template v-if="hasRoute">
          The map comes from OpenFreeMap. It sees which area you look at, but not your route.
          <NuxtLink
            v-if="canAllow"
            to="/settings"
            class="underline underline-offset-2 hover:text-default"
          >Get new routes by itself</NuxtLink>
        </template>
      </p>
      <UAlert
        v-if="problem !== ''"
        :title="problem"
        color="warning"
        variant="soft"
      />
    </div>
  </div>
</template>
