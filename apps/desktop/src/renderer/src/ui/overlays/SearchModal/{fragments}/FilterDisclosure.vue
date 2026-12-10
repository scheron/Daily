<script setup lang="ts">
import {useId} from "vue"

import BaseIcon from "@/ui/base/BaseIcon.vue"

import type {IconName} from "@/types/icons"

defineProps<{label: string; summary: string; icon: IconName; expanded: boolean}>()

const emit = defineEmits<{toggle: []}>()
const id = useId()
</script>

<template>
  <div class="border-base-300 border-t">
    <button
      type="button"
      class="hover:bg-base-200 focus-visible-accent min-h-10.5 flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1 text-left outline-none"
      :aria-expanded="expanded"
      :aria-controls="id"
      @click="emit('toggle')"
    >
      <BaseIcon :name="icon" class="text-base-content/65 size-4 shrink-0" />
      <span class="shrink-0 text-xs font-semibold">{{ label }}</span>
      <span class="text-base-content/70 ml-auto min-w-0 truncate text-right text-xs" :title="summary">{{ summary }}</span>
      <BaseIcon name="chevron-down" class="text-base-content/65 in-aria-expanded:rotate-180 size-3 shrink-0" />
    </button>
    <div v-show="expanded" :id="id" class="px-1 pb-2.5">
      <slot v-if="expanded" />
    </div>
  </div>
</template>
