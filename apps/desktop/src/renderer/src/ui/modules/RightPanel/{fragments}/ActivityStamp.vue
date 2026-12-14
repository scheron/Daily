<script setup lang="ts">
import {toLocaleDateTime, toTime} from "@daily/std"

defineProps<{at: string}>()
</script>

<template>
  <div class="activity-stamp contents">
    <time :datetime="at" :aria-label="toLocaleDateTime(at)" class="text-base-content/50 whitespace-nowrap text-[10px] tabular-nums leading-5">
      {{ toTime(at) }}
    </time>
    <div class="activity-source flex size-5 items-center justify-center rounded-full">
      <slot />
    </div>
  </div>
</template>
