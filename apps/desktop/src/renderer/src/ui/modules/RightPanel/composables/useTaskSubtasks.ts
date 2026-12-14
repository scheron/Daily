import {computed, watch} from "vue"
import {storeToRefs} from "pinia"

import {createSharedComposable} from "@/composables/createSharedComposable"
import {useSubtasksStore} from "@/stores/subtasks"
import {useTaskEditorStore} from "@/stores/task-editor"

import type {Subtask} from "@daily/protocol"

export const useTaskSubtasks = createSharedComposable(() => {
  const subtasksStore = useSubtasksStore()
  const taskEditorStore = useTaskEditorStore()
  const {editingTaskId, pendingSubtasks, pendingSavedSubtaskIds} = storeToRefs(taskEditorStore)

  const subtasks = computed<Subtask[]>(() => {
    if (!editingTaskId.value) return pendingSubtasks.value
    return [...subtasksStore.subtasksOf(editingTaskId.value).filter(({id}) => !pendingSavedSubtaskIds.value.has(id)), ...pendingSubtasks.value]
  })

  const count = computed(() => {
    const saved = editingTaskId.value ? subtasksStore.countOf(editingTaskId.value) : null
    if (!pendingSubtasks.value.length) return saved
    if (pendingSavedSubtaskIds.value.size) return {done: subtasks.value.filter((item) => item.done).length, total: subtasks.value.length}
    return {
      done: (saved?.done ?? 0) + pendingSubtasks.value.filter((item) => item.done).length,
      total: (saved?.total ?? 0) + pendingSubtasks.value.length,
    }
  })

  async function updateSubtask(id: Subtask["id"], updates: {content?: string; done?: boolean}): Promise<boolean> {
    if (taskEditorStore.isPendingId(id)) return taskEditorStore.updatePendingSubtask(id, updates)
    return subtasksStore.updateSubtask(id, updates)
  }

  async function removeSubtask(id: Subtask["id"]): Promise<boolean> {
    if (taskEditorStore.isPendingId(id)) return taskEditorStore.removePendingSubtask(id)
    return subtasksStore.removeSubtask(id)
  }

  watch(
    editingTaskId,
    (taskId) => {
      if (taskId) subtasksStore.loadSubtasks(taskId).catch(() => undefined)
    },
    {immediate: true},
  )

  return {
    subtasks,
    count,
    addSubtask: taskEditorStore.addSubtask,
    updateSubtask,
    removeSubtask,
    makeTask: subtasksStore.makeTask,
  }
})
