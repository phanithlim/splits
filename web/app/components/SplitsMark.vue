<script setup lang="ts">
// An S from two bends of a running track. The file for the browser tab, public/favicon.svg, has the same drawing.
const TRACK = 'M24 8.5H13.25a3.75 3.75 0 0 0 0 7.5h5.5a3.75 3.75 0 0 1 0 7.5H8'
</script>

<template>
  <svg
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
  >
    <rect
      width="32"
      height="32"
      rx="7"
      class="fill-primary"
    />
    <!-- It leans into the run. -->
    <g transform="matrix(1 0 -.176 1 2.8 0)">
      <path
        :d="TRACK"
        stroke-width="5"
        class="stroke-(--ui-text-inverted)"
      />
      <path
        :d="TRACK"
        stroke-width="0.9"
        class="stroke-primary"
      />
    </g>
  </svg>
</template>
