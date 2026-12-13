<script setup lang="ts">
import {computed, useTemplateRef} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import BaseInput from "@/ui/base/BaseInput.vue"

const value = defineModel<string>({required: true})
const byId = defineModel<boolean>("byId", {required: true})

const fieldRef = useTemplateRef("field")

const idToggleVariant = computed(() => (byId.value ? "primary" : "soft"))

function clear() {
  value.value = ""
  fieldRef.value?.focus()
}

function toggleMode() {
  byId.value = !byId.value
  fieldRef.value?.focus()
}
</script>

<template>
  <div class="relative w-full">
    <BaseIcon name="search" class="text-base-content/65 pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
    <BaseInput
      ref="field"
      v-model="value"
      :aria-label="byId ? 'Task ID' : 'Search tasks'"
      :placeholder="byId ? 'Enter task ID…' : 'Search tasks…'"
      class="bg-base-200 pr-17 h-9 pl-9 text-sm"
    />

    <div class="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
      <BaseButton v-if="value" type="button" aria-label="Clear search text" variant="ghost" icon="x-mark" size="xs" @click="clear" />
      <BaseButton
        type="button"
        aria-label="Search by task ID"
        :aria-pressed="byId"
        :variant="idToggleVariant"
        class="min-w-7.5"
        size="xs"
        @click="toggleMode"
      >
        ID
      </BaseButton>
    </div>
  </div>
</template>
