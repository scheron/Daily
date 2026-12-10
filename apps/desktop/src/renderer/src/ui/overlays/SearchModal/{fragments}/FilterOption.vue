<script setup lang="ts">
import BaseIcon from "@/ui/base/BaseIcon.vue"

defineProps<{selected: boolean}>()
</script>

<template>
  <button
    type="button"
    class="hover:bg-base-200 aria-pressed:bg-accent/10 focus-visible-accent flex min-h-7 w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-xs outline-none"
    :aria-pressed="selected"
  >
    <slot />
    <span class="ml-auto flex w-3.5 shrink-0 justify-center">
      <BaseIcon v-if="selected" name="check" class="text-accent size-3.5" />
    </span>
  </button>
</template>
