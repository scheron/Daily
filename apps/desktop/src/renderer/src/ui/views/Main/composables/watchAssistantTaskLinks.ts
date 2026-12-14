import {computed, onScopeDispose} from "vue"

import {Storage} from "@/api"
import {toasts} from "@/composables/useToasts"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {SHOW_ASSISTANT_TASK_CHANNEL} from "@shared/constants/assistant"

export function watchAssistantTaskLinks() {
  let navigating = false
  let disposed = false

  const editor = useTaskEditorStore()
  const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal({deferDiscard: true})
  const editorState = computed(() => [
    editor.editingTaskId,
    editor.draft,
    editor.subtaskDraft?.content,
    editor.pendingSubtasks,
    editor.pendingComments,
  ])

  async function openTask(taskId: string) {
    if (navigating) return
    navigating = true
    try {
      if (!(await getAvailableTask(taskId)) || disposed) return
      while (editor.editingTaskId !== taskId) {
        const stateBeforePrompt = editorState.value
        if (!(await confirmLeaveIfDirty()) || disposed) return
        if (editor.isDirty && editorState.value !== stateBeforePrompt) continue
        const confirmedState = editorState.value
        const task = await getAvailableTask(taskId)
        if (!task || disposed) return
        if (editorState.value !== confirmedState) continue
        await editor.open(task)
        return
      }
    } catch (error) {
      console.error("Could not open Assistant task", error)
      toasts.error("Couldn't open task")
    } finally {
      navigating = false
    }
  }

  async function getAvailableTask(taskId: string) {
    const task = await Storage.getTask(taskId)
    if (task?.id === taskId && !task.deletedAt) return task
    if (!disposed) toasts.error("Task is no longer available")
    return null
  }

  const unsubscribe = window.BridgeIPC.on(SHOW_ASSISTANT_TASK_CHANNEL, openTask)

  onScopeDispose(() => {
    disposed = true
    unsubscribe()
  })
}
