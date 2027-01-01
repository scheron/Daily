<script setup lang="ts">
import {computed, nextTick, useId, useTemplateRef, watch} from "vue"
import {storeToRefs} from "pinia"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {useTaskActivity} from "./composables/useTaskActivity"
import {toActivityDateLabel} from "./utils/toActivityDateLabel"
import CommentItem from "./{fragments}/CommentItem"
import HistoryEvent from "./{fragments}/HistoryEvent"

import type {Task, TaskComment} from "@daily/protocol"

const emit = defineEmits<{"open-task": [taskId: Task["id"]]}>()

let editButton: HTMLElement | null = null

const {editingTaskId, isNew} = storeToRefs(useTaskEditorStore())

const sortRef = useTemplateRef("sort")
const id = useId()

const {isOnlyComments, isNewestFirst, today, days, removeComment} = useTaskActivity()
const sortVariant = computed(() => (isNewestFirst.value ? "ghost-muted-selected" : "ghost-muted"))
const commentsVariant = computed(() => (isOnlyComments.value ? "ghost-muted-selected" : "ghost-muted"))

function editComment(id: TaskComment["id"], event: MouseEvent) {
  editButton = event.currentTarget as HTMLElement
  nestedTarget.value = {kind: "comment", id}
}

watch([editingTaskId, isNew], () => {
  editButton = null
})

watch(nestedTarget, async (target, previous) => {
  if (target || previous?.kind !== "comment") return
  await nextTick()
  if (nestedTarget.value || !editButton) return
  const button = editButton.isConnected ? editButton : sortRef.value?.$el
  button?.focus({preventScroll: true})
  editButton = null
})
</script>

<template>
  <section aria-label="Activity timeline" class="px-4 pb-4">
    <div class="flex min-h-8 items-center gap-1.5 text-sm font-semibold" style="-webkit-app-region: no-drag">
      <BaseIcon name="message" class="size-4" />
      <h2 class="flex-1">Activity</h2>
      <BaseButton
        ref="sort"
        :variant="sortVariant"
        icon="arrow-up-down"
        size="xs"
        aria-label="Newest first"
        :aria-pressed="isNewestFirst"
        :tooltip="isNewestFirst ? 'Oldest first' : 'Newest first'"
        @click="isNewestFirst = !isNewestFirst"
      />
      <BaseButton
        :variant="commentsVariant"
        icon="message"
        size="xs"
        aria-label="Only comments"
        :aria-pressed="isOnlyComments"
        :tooltip="isOnlyComments ? 'Show all activity' : 'Only comments'"
        @click="isOnlyComments = !isOnlyComments"
      />
    </div>

    <div class="timeline">
      <div v-if="!days.length" class="flex flex-col items-center justify-center gap-2 p-4 text-center">
        <BaseIcon name="message" class="text-base-content/15 size-7" />
        <span class="text-base-content/50 text-sm">No activity yet</span>
      </div>

      <section v-for="group in days" :key="group.day" :aria-labelledby="`${id}-day-${group.day}`" class="activity-day">
        <h3 :id="`${id}-day-${group.day}`" class="day-heading text-base-content/70 flex items-center text-xs font-semibold">
          {{ toActivityDateLabel(group.day, today) }}
        </h3>
        <template v-for="item in group.entries" :key="item.key">
          <CommentItem
            v-if="item.comment"
            :comment="item.comment"
            @edit="editComment(item.comment.id, $event)"
            @remove="removeComment(item.comment.id)"
            @open-task="emit('open-task', $event)"
          />
          <HistoryEvent v-else-if="item.event" :event="item.event" :today="today" />
        </template>
      </section>
    </div>
  </section>
</template>

<style scoped>
.timeline {
  --day-height: 2rem;
  --rail: 3rem;
  --stamp-width: calc(var(--rail) + 0.625rem);
  --entry-gap: 0.375rem;
  --rail-color: color-mix(in oklab, var(--color-base-content) 16%, transparent);
}

.timeline :deep(:focus-visible) {
  scroll-margin-block-start: calc(var(--day-height) + 0.25rem);
}

.activity-day {
  position: relative;
}

.activity-day::before,
.day-heading::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline-start: var(--rail);
  border-inline-start: 1px solid var(--rail-color);
  pointer-events: none;
}

.day-heading {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  height: var(--day-height);
  padding-inline-start: calc(var(--stamp-width) + var(--entry-gap));
  background: var(--color-base-100);
}

.day-heading::after {
  content: "";
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: var(--rail);
  width: 0.4375rem;
  height: 0.4375rem;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: var(--color-base-content);
  box-shadow: 0 0 0 0.1875rem var(--color-base-100);
}

.activity-day:first-child .day-heading::after {
  background: var(--color-accent);
}

.timeline :deep(:is(.history-row, .comment-row)) {
  display: grid;
  align-items: start;
  grid-template-columns: var(--stamp-width) minmax(0, 1fr);
  column-gap: var(--entry-gap);
  padding-block: 0.25rem 0.75rem;
}

.timeline :deep(.activity-stamp) {
  position: sticky;
  inset-block-start: calc(var(--day-height) + 0.25rem);
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1.25rem;
  align-items: start;
  gap: 0.375rem;
  text-align: end;
}

.timeline :deep(.activity-source:has([data-source]:is(:hover, :focus-visible))) {
  height: auto;
}

.timeline :deep(.activity-source [data-source]:is(:hover, :focus-visible)) {
  display: grid;
  height: auto;
  grid-template: 1.25rem auto / minmax(0, 1fr);
  justify-items: center;
  row-gap: 5px;
}

.timeline :deep(.activity-source [data-source]:is(:hover, :focus-visible)::after) {
  position: static;
  width: max-content;
  max-width: var(--stamp-width);
  justify-self: end;
  overflow-wrap: anywhere;
  text-align: start;
  white-space: normal;
}

.timeline :deep(.activity-source) {
  background: var(--color-base-100);
}
</style>
