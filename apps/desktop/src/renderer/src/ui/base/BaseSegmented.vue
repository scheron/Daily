<script setup lang="ts" generic="T extends string">
import {useTemplateRef} from "vue"

import {useSegmentedNavigation} from "@/composables/useSegmentedNavigation"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {cn} from "@/utils/ui/tailwindcss"

import type {IconName} from "@/types/icons"

type Option = {value: T; label: string; icon?: IconName; activeClass?: string}

const props = defineProps<{
  options: Option[]
}>()

const model = defineModel<T>({required: true})

const optionEls = useTemplateRef<HTMLElement[]>("optionEls")

const {tabStopIndex, stepByKey} = useSegmentedNavigation(() => props.options, model)

function getOptionClasses(isActive: boolean, opt: Option) {
  return cn(
    "focus-visible-accent cursor-pointer rounded transition-colors outline-none",
    opt.icon ? "flex items-center px-1.5 py-1" : "px-2.5 py-1",
    isActive ? (opt.activeClass ?? "bg-accent text-base-100") : "text-base-content/60 hover:text-base-content",
  )
}

function onKeydown(event: KeyboardEvent, index: number) {
  const next = stepByKey(event.key, index)
  if (next === null) return

  event.preventDefault()
  optionEls.value?.[next]?.focus()
}
</script>

<template>
  <div role="radiogroup" class="bg-base-300 inline-flex items-center gap-0.5 rounded-md p-0.5 text-xs">
    <button
      v-for="(opt, index) in options"
      :key="opt.value"
      ref="optionEls"
      v-tooltip="opt.icon ? opt.label : ''"
      type="button"
      role="radio"
      :aria-checked="model === opt.value"
      :aria-label="opt.icon ? opt.label : undefined"
      :tabindex="index === tabStopIndex ? 0 : -1"
      :class="getOptionClasses(model === opt.value, opt)"
      @click="model = opt.value"
      @keydown="onKeydown($event, index)"
    >
      <BaseIcon v-if="opt.icon" :name="opt.icon" class="size-4" />
      <template v-else>{{ opt.label }}</template>
    </button>
  </div>
</template>
