<script setup lang="ts">
const { profile } = useProfile()

// The form tells what is chosen, so the drawing changes before Save.
const sex = ref<Profile['sex']>(null)
</script>

<template>
  <div class="grid gap-x-12 gap-y-8 lg:h-full lg:min-h-0 lg:grid-cols-2">
    <section>
      <h2>Age and sex</h2>
      <p class="mb-5 max-w-prose text-sm text-pretty text-muted">
        They rate your VO2 max and choose the body drawing of your strength training. They never leave Splits.
      </p>
      <ProfileForm @choose="chosen => sex = chosen" />
    </section>
    <BodyDrawing
      :key="sex === 'female' ? 'female' : 'male'"
      :sex="sex"
      :work="[]"
      class="body h-96 lg:h-auto lg:max-h-160 lg:min-h-0"
      :class="{ 'opacity-40': profile === undefined || sex === null }"
    />
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .body {
    animation: turn 420ms cubic-bezier(0.23, 1, 0.32, 1);
    transition: opacity 200ms;
  }
}

@keyframes turn {
  from { transform: scaleX(0.6); }
}
</style>
