import {computed, toValue} from "vue"

import {groupTasksByDay} from "@daily/protocol"

import {useTasksStore} from "@/stores/tasks"

import type {Branch, Day} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

export function useMilestoneProjectDays(branchId: MaybeRefOrGetter<Branch["id"]>) {
  const tasksStore = useTasksStore()

  return computed<Day[]>(() => {
    const targetBranchId = toValue(branchId)
    const dated = tasksStore.tasks.filter((task) => task.branchId === targetBranchId && task.scheduled)
    return groupTasksByDay({tasks: dated, tags: dated.flatMap((task) => task.tags)})
  })
}
