<script setup lang="ts">
import {computed, nextTick, ref, watch} from "vue"
import {useNow} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {toISODate} from "@daily/std"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {useTaskComments} from "@/ui/modules/RightPanel/composables/useTaskComments"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {useTaskHistory} from "../History/composables/useTaskHistory"
import {toActivityDateLabel} from "../../utils/toActivityDateLabel"
import HistoryEvent from "../History/{fragments}/HistoryEvent.vue"
import CommentItem from "./{fragments}/CommentItem"

import type {TaskComment, TaskEvent} from "@daily/protocol"

type ActivityItem = {key: string; at: string; comment?: TaskComment; event?: TaskEvent}

let commentOpener: HTMLElement | null = null

const {editingTaskId} = storeToRefs(useTaskEditorStore())

const isOnlyComments = ref(false)
const isNewestFirst = ref(true)
const collapsedDays = ref(new Set<string>())

const sortVariant = computed(() => (isNewestFirst.value ? "ghost-muted-selected" : "ghost-muted"))
const commentsVariant = computed(() => (isOnlyComments.value ? "ghost-muted-selected" : "ghost-muted"))

const {comments, removeComment} = useTaskComments()
const {events} = useTaskHistory()
const now = useNow({interval: 1000})

const today = computed(() => toISODate(now.value))

const items = computed<ActivityItem[]>(() => {
  const all: ActivityItem[] = comments.value.map((comment) => ({key: `c:${comment.id}`, at: comment.createdAt, comment}))
  if (!isOnlyComments.value) all.push(...events.value.map((event) => ({key: `e:${event.id}`, at: event.createdAt, event})))
  all.sort((a, b) => {
    if (a.at !== b.at) return a.at < b.at ? -1 : 1
    const sequence = (a.event?.sequence ?? 0) - (b.event?.sequence ?? 0)
    if (sequence) return sequence
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  })
  return isNewestFirst.value ? all.reverse() : all
})

const days = computed(() => {
  const groups = new Map<string, ActivityItem[]>()
  for (const item of items.value) {
    const day = toISODate(new Date(item.at))
    const group = groups.get(day)
    if (group) group.push(item)
    else groups.set(day, [item])
  }
  return [...groups].map(([day, entries]) => ({day, entries}))
})

function toggleDay(day: string) {
  if (!collapsedDays.value.delete(day)) collapsedDays.value.add(day)
}

function openComment(id: TaskComment["id"], event: MouseEvent) {
  commentOpener = event.currentTarget as HTMLElement
  nestedTarget.value = {kind: "comment", id}
}

watch(editingTaskId, () => collapsedDays.value.clear())

watch(nestedTarget, async (target, previous) => {
  if (target || previous?.kind !== "comment") return
  await nextTick()
  if (commentOpener?.isConnected) commentOpener.focus({preventScroll: true})
  commentOpener = null
})
</script>

<template>
  <section class="flex flex-col">
    <div class="flex min-h-8 items-center gap-1.5 px-4 text-sm font-semibold">
      <BaseIcon name="message" class="size-4" />
      <span>Activity</span>
      <div aria-hidden="true" class="flex-1" />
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

    <div v-if="!items.length" class="flex flex-col items-center justify-center gap-2 p-4 text-center">
      <BaseIcon name="message" class="text-base-content/15 size-7" />
      <span class="text-base-content/50 text-sm">No activity yet</span>
    </div>

    <div v-else>
      <section v-for="group in days" :key="group.day" :aria-labelledby="`activity-day-${group.day}`" class="mt-1.5 first:mt-1">
        <h3 :id="`activity-day-${group.day}`" class="text-base-content/70 mx-4 mb-1.5 text-[.8rem] font-semibold leading-normal">
          <button
            type="button"
            :aria-expanded="!collapsedDays.has(group.day)"
            :aria-controls="`activity-entries-${group.day}`"
            class="hover:bg-base-300/80 hover:text-base-content focus-visible:bg-base-300/80 focus-visible:text-base-content flex min-h-6 w-full cursor-pointer items-center justify-between gap-2 rounded px-2 text-left outline-hidden"
            @click="toggleDay(group.day)"
          >
            <span>{{ toActivityDateLabel(group.day, today) }}</span>
            <BaseIcon :name="collapsedDays.has(group.day) ? 'plus' : 'minus'" aria-hidden="true" class="pointer-events-none size-4" />
          </button>
        </h3>
        <div v-show="!collapsedDays.has(group.day)" :id="`activity-entries-${group.day}`" class="mx-4">
          <template v-for="item in group.entries" :key="item.key">
            <CommentItem
              v-if="item.comment"
              :comment="item.comment"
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
