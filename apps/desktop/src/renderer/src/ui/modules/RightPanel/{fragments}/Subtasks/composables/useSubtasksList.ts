import {computed, ref} from "vue"
import {storeToRefs} from "pinia"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useTaskSubtasks} from "@/ui/modules/RightPanel/composables/useTaskSubtasks"

import type {Subtask} from "@daily/protocol"

export function useSubtasksList() {
  const {subtaskDraft} = storeToRefs(useTaskEditorStore())

  const isHidingCompleted = ref(false)

  const {subtasks, count, updateSubtask, removeSubtask} = useTaskSubtasks()
  const visibleSubtasks = computed(() => (isHidingCompleted.value ? subtasks.value.filter((subtask) => !subtask.done) : subtasks.value))

  function startDraft() {
    subtaskDraft.value ??= {content: "", saving: false}
  }

  function setSubtaskDone(id: Subtask["id"], done: boolean) {
    return updateSubtask(id, {done})
  }

  return {
    subtaskDraft,
    isHidingCompleted,
    visibleSubtasks,
    count,
    startDraft,
    setSubtaskDone,
    updateSubtask,
    removeSubtask,
  }
}
