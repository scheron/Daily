<script setup lang="ts">
import {computed} from "vue"

import {useBranchesStore} from "@/stores/branches"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import AgentIcon from "@/ui/common/(icons)/AgentIcon.vue"
import ProjectIcon from "@/ui/common/(icons)/ProjectIcon.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {formatHistoryEvent} from "./utils/formatHistoryEvent"
import ActivityStamp from "../../../ActivityStamp.vue"

import type {TaskEvent} from "@daily/protocol"

const props = defineProps<{event: TaskEvent; today: string}>()

const branchesStore = useBranchesStore()

const formatted = computed(() => formatHistoryEvent(props.event, props.today, branchesStore.branchesMap))
const markerAttrs = computed(() =>
  formatted.value.sourceLabel
    ? {role: "img", "aria-label": formatted.value.sourceLabel, "data-source": formatted.value.sourceLabel, tabindex: 0}
    : {},
)
const fromEndpointClass = computed(() => cn("inline-flex max-w-full items-center gap-1 align-bottom", formatted.value.transition?.from.textClass))
const toEndpointClass = computed(() => cn("inline-flex max-w-full items-center gap-1 align-bottom", formatted.value.transition?.to.textClass))
const markerClass = computed(() =>
  cn("history-source relative flex size-5 shrink-0 items-center justify-center", [
    Boolean(formatted.value.sourceLabel) ? "text-accent" : "text-base-content/60",
  ]),
)
</script>

<template>
  <div class="history-row relative grid grid-cols-[2rem_20px_minmax(0,1fr)] items-start gap-1.5 py-1" tabindex="0">
    <ActivityStamp :at="event.createdAt">
      <div :class="markerClass" v-bind="markerAttrs">
        <BaseIcon v-if="event.kind === 'agent'" name="logo" class="size-3.5" />
        <AgentIcon v-else-if="event.kind === 'mcp'" :name="event.provider ?? ''" class="size-3.5" />
        <BaseIcon v-else :name="formatted.icon" class="size-3.5" />
      </div>
    </ActivityStamp>

    <span class="min-w-0 text-xs leading-5">
      <template v-if="formatted.transition">
        <span :class="fromEndpointClass" :style="{color: formatted.transition.from.color}">
          <ProjectIcon v-if="formatted.transition.from.project" :project="formatted.transition.from.project" class="size-3" />
          <BaseIcon v-else-if="formatted.transition.from.icon" :name="formatted.transition.from.icon" class="size-3" />
          <span class="min-w-0 break-words">{{ formatted.transition.from.label }}</span>
        </span>
        →
        <span :class="toEndpointClass" :style="{color: formatted.transition.to.color}">
          <ProjectIcon v-if="formatted.transition.to.project" :project="formatted.transition.to.project" class="size-3" />
          <BaseIcon v-else-if="formatted.transition.to.icon" :name="formatted.transition.to.icon" class="size-3" />
          <span class="min-w-0 break-words">{{ formatted.transition.to.label }}</span>
        </span>
      </template>
      <template v-else>{{ formatted.verb }}</template>
    </span>
  </div>
</template>

<style scoped>
.history-row:focus-visible,
.history-source:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
  border-radius: 0.25rem;
}

.history-source[data-source]::after {
  content: attr(data-source);
  position: absolute;
  left: 0;
  bottom: calc(100% + 5px);
  z-index: 5;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  background: var(--color-base-content);
  color: var(--color-base-100);
  font-size: 0.75rem;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

.history-source:hover::after,
.history-source:focus-visible::after {
  opacity: 1;
  visibility: visible;
}
</style>
