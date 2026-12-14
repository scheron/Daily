import {computed, ref, watch} from "vue"
import {useNow} from "@vueuse/core"
import {storeToRefs} from "pinia"

import {toISODate} from "@daily/std"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useTaskHistory} from "../{fragments}/History/composables/useTaskHistory"
import {useTaskComments} from "./useTaskComments"

import type {TaskComment, TaskEvent} from "@daily/protocol"

type ActivityItem = {key: string; at: number; comment?: TaskComment; event?: TaskEvent}

export function useTaskActivity() {
  const {editingTaskId, isNew} = storeToRefs(useTaskEditorStore())
  const isOnlyComments = ref(false)
  const isNewestFirst = ref(true)
  const collapsedDays = ref(new Set<string>())

  const {comments, removeComment} = useTaskComments()
  const {events} = useTaskHistory()
  const now = useNow({interval: 1000})
  const today = computed(() => toISODate(now.value))

  const days = computed(() => {
    const items: ActivityItem[] = comments.value.map((comment) => ({key: `c:${comment.id}`, at: Date.parse(comment.createdAt), comment}))
    if (!isOnlyComments.value) items.push(...events.value.map((event) => ({key: `e:${event.id}`, at: Date.parse(event.createdAt), event})))
    items.sort((a, b) => {
      const time = a.at - b.at
      if (time) return time
      const sequence = (a.event?.sequence ?? 0) - (b.event?.sequence ?? 0)
      if (sequence) return sequence
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
    })
    if (isNewestFirst.value) items.reverse()

    const groups = new Map<string, ActivityItem[]>()
    for (const item of items) {
      const day = toISODate(item.at)
      const group = groups.get(day)
      if (group) group.push(item)
      else groups.set(day, [item])
    }
    return [...groups].map(([day, entries]) => ({day, entries}))
  })

  function toggleDay(day: string) {
    if (!collapsedDays.value.delete(day)) collapsedDays.value.add(day)
  }

  watch([editingTaskId, isNew], () => {
    collapsedDays.value.clear()
    isOnlyComments.value = false
    isNewestFirst.value = true
  })

  return {isOnlyComments, isNewestFirst, collapsedDays, today, days, toggleDay, removeComment}
}
