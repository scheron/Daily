import {ref, toValue} from "vue"

import {useSubtasksStore} from "@/stores/subtasks"

import type {Subtask, Task} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

type SubtaskDraft = {content: string; saving: boolean}

type SubtaskDraftContext = {
  editingTaskId: MaybeRefOrGetter<Task["id"] | null>
  addPendingSubtask: (content: string) => boolean
  pendingSubtasks: MaybeRefOrGetter<Subtask[]>
}

export function useSubtaskDraft({editingTaskId, addPendingSubtask, pendingSubtasks}: SubtaskDraftContext) {
  let write: Promise<Subtask | null> | null = null

  const subtasksStore = useSubtasksStore()
  const subtaskDraft = ref<SubtaskDraft | null>(null)

  async function addSubtask(content: string, taskId = toValue(editingTaskId)): Promise<Subtask | null> {
    if (taskId) return subtasksStore.addSubtask(taskId, content)
    if (!addPendingSubtask(content)) return null
    return toValue(pendingSubtasks).at(-1) ?? null
  }

  async function saveSubtaskDraft(keepAdding = false): Promise<boolean> {
    const current = subtaskDraft.value
    if (!current) return true

    const content = current.content.trim()
    if (!content) {
      if (!keepAdding) subtaskDraft.value = null
      return true
    }

    if (!current.saving) {
      current.saving = true
      write = addSubtask(content).finally(() => (current.saving = false))
    }
    if (!(await write)) return false
    if (subtaskDraft.value === current) {
      if (keepAdding) current.content = ""
      else subtaskDraft.value = null
    }
    return true
  }

  return {subtaskDraft, addSubtask, saveSubtaskDraft}
}
