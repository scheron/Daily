<script setup lang="ts">
import {computed, nextTick, onMounted, useId, useTemplateRef, watch} from "vue"
import {storeToRefs} from "pinia"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {cn} from "@/utils/ui/tailwindcss"
import {toActivityDateLabel} from "../../utils/toActivityDateLabel"
import HistoryEvent from "../History/{fragments}/HistoryEvent.vue"
import CommentItem from "./{fragments}/CommentItem"

import type {TaskComment} from "@daily/protocol"
import type {useTaskActivity} from "../../composables/useTaskActivity"

const props = defineProps<{activity: ReturnType<typeof useTaskActivity>; full?: boolean}>()

let openerContainer: HTMLElement | null = null

const {editingTaskId, isNew} = storeToRefs(useTaskEditorStore())

const backRef = useTemplateRef<InstanceType<typeof BaseButton>>("back")
const viewAllRef = useTemplateRef<InstanceType<typeof BaseButton>>("viewAll")
const feedRef = useTemplateRef<HTMLElement>("feed")
const id = useId()

const {isOnlyComments, isNewestFirst, collapsedDays, today, days, toggleDay, removeComment} = props.activity
const sectionClass = computed(() => cn("flex min-h-0 flex-col", {"flex-1": props.full}))
const sortVariant = computed(() => (isNewestFirst.value ? "ghost-muted-selected" : "ghost-muted"))
const commentsVariant = computed(() => (isOnlyComments.value ? "ghost-muted-selected" : "ghost-muted"))
const headerClass = computed(() =>
  cn("flex shrink-0 items-center gap-1.5 px-4 text-sm font-semibold", [props.full ? "h-toolbar border-base-content/10 border-b" : "min-h-8"]),
)
const feedClass = computed(() => cn({"timeline min-h-0 flex-1 overflow-y-auto px-4 pb-4": props.full}))

function openComment(id: TaskComment["id"], row: HTMLElement) {
  openerContainer = row
  nestedTarget.value = {kind: "comment", id}
}

function openActivity(event: MouseEvent) {
  openerContainer = event.currentTarget as HTMLElement
  nestedTarget.value = {kind: "activity"}
}

function onToggleDay(day: string, event: MouseEvent) {
  const feed = feedRef.value
  const section = (event.currentTarget as HTMLElement).closest("section")
  if (props.full && feed && section && !collapsedDays.value.has(day)) {
    const offset = section.getBoundingClientRect().top - feed.getBoundingClientRect().top
    if (offset < 0) feed.scrollTop += offset
  }
  toggleDay(day)
}

watch([editingTaskId, isNew], () => {
  openerContainer = null
})

watch(nestedTarget, async (target, previous) => {
  const container = openerContainer
  if (!container || target || (previous?.kind !== "comment" && previous?.kind !== "activity")) return
  await nextTick()
  if (nestedTarget.value || openerContainer !== container) return
  const opener = previous.kind === "activity" ? container : container.querySelector<HTMLElement>("[data-comment-opener]")
  const button = opener?.isConnected ? opener : (viewAllRef.value?.$el as HTMLElement | undefined)
  button?.focus({preventScroll: true})
  openerContainer = null
})

onMounted(() => {
  const back = backRef.value?.$el as HTMLElement | undefined
  back?.focus({preventScroll: true})
})
</script>

<template>
  <section :class="sectionClass" :aria-label="full ? 'Activity timeline' : undefined">
    <div :class="headerClass" style="-webkit-app-region: no-drag">
      <BaseButton
        v-if="full"
        ref="back"
        variant="ghost"
        icon="chevron-left"
        size="sm"
        tooltip="Back (Esc)"
        aria-label="Back"
        @click="nestedTarget = null"
      />
      <BaseIcon v-else name="message" class="size-4" />
      <h2 class="flex-1">Activity</h2>
      <BaseButton v-if="!full" ref="viewAll" variant="primary-ghost" size="xs" @click="openActivity">View all</BaseButton>
      <BaseButton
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

    <div ref="feed" :class="feedClass">
      <div v-if="!days.length" class="flex flex-col items-center justify-center gap-2 p-4 text-center">
        <BaseIcon name="message" class="text-base-content/15 size-7" />
        <span class="text-base-content/50 text-sm">No activity yet</span>
      </div>

      <section v-for="group in days" :key="group.day" :aria-labelledby="`${id}-day-${group.day}`" class="activity-day">
        <h3 :id="`${id}-day-${group.day}`" class="day-heading text-base-content/70 text-[.8rem] font-semibold leading-normal">
          <button
            type="button"
            :aria-expanded="!collapsedDays.has(group.day)"
            :aria-controls="`${id}-entries-${group.day}`"
            class="day-button hover:bg-base-300/80 hover:text-base-content focus-visible:bg-base-300/80 focus-visible:text-base-content outline-hidden flex min-h-6 w-full cursor-pointer items-center justify-between gap-2 rounded px-2 text-left"
            @click="onToggleDay(group.day, $event)"
          >
            <span class="day-label">{{ toActivityDateLabel(group.day, today) }}</span>
            <BaseIcon :name="collapsedDays.has(group.day) ? 'plus' : 'minus'" aria-hidden="true" class="pointer-events-none size-4" />
          </button>
        </h3>
        <div v-show="!collapsedDays.has(group.day)" :id="`${id}-entries-${group.day}`" class="day-entries">
          <template v-for="item in group.entries" :key="item.key">
            <CommentItem
              v-if="item.comment"
              :comment="item.comment"
              :full="full"
              @open="openComment(item.comment.id, $event)"
              @remove="removeComment(item.comment.id)"
            />
            <HistoryEvent v-else-if="item.event" :event="item.event" :today="today" />
          </template>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.activity-day {
  margin-block-start: 0.375rem;
  margin-inline: 1rem;
}

.activity-day:first-child {
  margin-block-start: 0.25rem;
}

.day-heading {
  margin-block-end: 0.375rem;
}

.timeline {
  --day-height: 2rem;
  --date-width: 4.875rem;
  --rail: calc(var(--date-width) + 0.625rem);
  --rail-color: color-mix(in oklab, var(--color-base-content) 16%, transparent);
  scroll-padding-block-start: calc(var(--day-height) + 1.5rem);
}

.timeline .activity-day {
  position: relative;
  margin: 0;
}

.timeline .activity-day::before,
.timeline .day-heading::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline-start: var(--rail);
  border-inline-start: 1px solid var(--rail-color);
  pointer-events: none;
}

.timeline .day-heading {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  height: var(--day-height);
  margin: 0;
  background: var(--color-base-100);
}

.timeline .day-button {
  position: relative;
  height: 100%;
  padding-inline-start: 0;
}

.timeline .day-label {
  width: calc(var(--date-width) - 0.375rem);
  text-align: end;
  font-size: 0.7rem;
}

.timeline .day-button::after {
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

.timeline .activity-day:first-child .day-button::after {
  background: var(--color-accent);
}

.timeline :deep(:is(.history-row, .comment-row)) {
  grid-template-columns: calc(var(--date-width) + 1.25rem) minmax(0, 1fr);
  column-gap: 0.625rem;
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
  max-width: calc(var(--date-width) + 1.25rem);
  justify-self: end;
  overflow-wrap: anywhere;
  text-align: start;
  white-space: normal;
}

.timeline :deep(.activity-source) {
  background: var(--color-base-100);
}
</style>
