<script setup lang="ts">
import {useTemplateRef} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import BaseInput from "@/ui/base/BaseInput.vue"

const value = defineModel<string>({required: true})

const fieldRef = useTemplateRef("field")

function clear() {
  value.value = ""
  fieldRef.value?.focus()
}
</script>

<template>
  <div class="relative w-full">
    <BaseIcon name="search" class="text-base-content/65 pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
    <BaseInput ref="field" v-model="value" aria-label="Search tasks" placeholder="Search tasks…" class="bg-base-200 h-9 pl-9 pr-10 text-sm" />

    <BaseButton
      v-if="value"
      aria-label="Clear search text"
      class="absolute right-1.5 top-1/2 -translate-y-1/2"
      variant="ghost"
      icon="x-mark"
      size="xs"
      @click="clear"
    />
  </div>
</template>
