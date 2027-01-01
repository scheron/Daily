import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {nestedTarget} from "../nestedTarget"

import type {Task} from "@daily/protocol"

export function useReferencedTaskNavigation() {
  let navigating = false

  const taskEditorStore = useTaskEditorStore()
  const tasksStore = useTasksStore()
  const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal()

  async function openReferencedTask(taskId: Task["id"]) {
    if (navigating) return
    navigating = true
    try {
      if (taskId === taskEditorStore.editingTaskId) {
        nestedTarget.value = null
        return
      }

      const target = tasksStore.findTaskById(taskId)
      if (!target || target.deletedAt) return

      if (!(await confirmLeaveIfDirty())) return

      await taskEditorStore.open(taskId)
    } finally {
      navigating = false
    }
  }

  return {openReferencedTask}
}
