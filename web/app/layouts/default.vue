<script setup lang="ts">
const LINKS = [
  { label: 'Overview', to: '/', icon: 'i-lucide-gauge' },
  { label: 'Activities', to: '/activities', icon: 'i-lucide-list' },
  { label: 'Year review', to: '/year', icon: 'i-lucide-medal' },
  { label: 'Studio', to: '/studio', icon: 'i-lucide-images' },
  { label: 'Settings', to: '/settings', icon: 'i-lucide-settings' }
]

const route = useRoute()

// A single activity belongs to Activities.
function isActive(to: string): boolean {
  return to === '/' ? route.path === '/' : route.path.startsWith(to)
}
</script>

<template>
  <div class="flex h-dvh flex-col xl:flex-row">
    <!-- A bar on top, and a rail at the side where the screen is wide enough. It is the same on every page. -->
    <header
      class="flex h-14 shrink-0 items-center gap-1 border-b border-default px-2 sm:h-12 sm:gap-6 sm:px-6 lg:px-8 xl:h-full xl:w-22 xl:flex-col xl:items-stretch xl:gap-5 xl:border-r xl:border-b-0 xl:px-2 xl:py-4"
      :class="{ 'max-xl:hidden': route.meta.fills === true }"
    >
      <NuxtLink
        to="/"
        class="flex items-center gap-2 rounded-md font-display text-lg/tight font-semibold text-highlighted focus-visible:outline-2 focus-visible:outline-primary max-[440px]:hidden xl:flex-col xl:gap-1.5"
      >
        <SplitsMark class="size-6 xl:size-9" />
        Splits
      </NuxtLink>
      <nav
        aria-label="Main"
        class="relative flex flex-1 max-sm:justify-between xl:flex-col xl:gap-1"
      >
        <ActiveMark
          :choice="route.path"
          class="hidden bg-primary/10 xl:block"
        />
        <NuxtLink
          v-for="link in LINKS"
          :key="link.to"
          :to="link.to"
          class="relative flex flex-col items-center rounded-md px-1 py-1.5 text-[0.6875rem]/4 font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-primary sm:flex-row sm:px-2.5 sm:text-sm xl:flex-col xl:gap-1 xl:px-0 xl:py-2.5 xl:text-xs"
          :class="isActive(link.to) ? 'text-primary' : 'text-muted hover:text-default xl:hover:bg-elevated'"
          :aria-current="isActive(link.to) ? 'page' : undefined"
        >
          <UIcon
            :name="link.icon"
            class="size-5 shrink-0 sm:hidden xl:block xl:size-6"
          />
          {{ link.label }}
        </NuxtLink>
      </nav>
      <div class="flex items-center gap-1 sm:gap-6 xl:flex-col xl:gap-3">
        <SyncLine />
        <UColorModeButton class="max-[360px]:hidden" />
      </div>
    </header>
    <!-- The page itself never scrolls. Long lists scroll in their own panel. -->
    <main class="min-h-0 min-w-0 flex-1 overflow-y-auto">
      <!-- An editor needs all the room it can get. -->
      <slot v-if="route.meta.fills === true" />
      <UContainer
        v-else
        class="h-full py-4"
      >
        <slot />
      </UContainer>
    </main>
  </div>
</template>
