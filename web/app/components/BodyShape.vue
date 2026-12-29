<script setup lang="ts">
// The front of a body in one colour, for a choice.
const props = defineProps<{ sex: 'male' | 'female' }>()

const front = shallowRef<{ view_box: string, parts: { muscle: string, paths: string[] }[] }>()

onMounted(async () => {
  if (props.sex === 'female') {
    const file = await import('~/assets/body/female.json')
    front.value = file.default.front
  } else {
    const file = await import('~/assets/body/male.json')
    front.value = file.default.front
  }
})
</script>

<template>
  <svg
    :viewBox="front === undefined ? '0 0 100 200' : front.view_box"
    class="shape"
    aria-hidden="true"
  >
    <template v-if="front !== undefined">
      <g
        v-for="part in front.parts"
        :key="part.muscle"
      >
        <path
          v-for="(path, index) in part.paths"
          :key="index"
          :d="path"
        />
      </g>
    </template>
  </svg>
</template>

<style scoped>
.shape {
  fill: currentColor;
  transition: color 200ms;
}
</style>
