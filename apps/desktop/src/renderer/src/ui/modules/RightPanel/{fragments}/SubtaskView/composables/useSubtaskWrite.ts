import {computed, onBeforeUnmount, ref, watch} from "vue"

import {useSubtasksStore} from "@/stores/subtasks"
import {useTaskEditorStore} from "@/stores/task-editor"
import {openedSubtaskId} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {useTaskSubtasks} from "@/ui/modules/RightPanel/composables/useTaskSubtasks"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"

import type {Subtask} from "@daily/protocol"

const WRITE_DELAY_MS = 400

export function useSubtaskWrite(subtaskId: Subtask["id"]) {
  const taskEditorStore = useTaskEditorStore()
  const subtasksStore = useSubtasksStore()
  const {subtasks, addSubtask, updateSubtask, removeSubtask, makeTask: makeSubtask} = useTaskSubtasks()
  const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal()

  const taskId = taskEditorStore.editingTaskId
  const targetId = ref(subtaskId)
  const subtask = computed(() => subtasks.value.find((item) => item.id === targetId.value))
  const isDeleting = computed(() => taskEditorStore.isPendingSubtaskDeleting(targetId.value))
  const content = ref(subtask.value?.content ?? "")
  let pending: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let writing: Promise<boolean> = Promise.resolve(true)
  let queued = 0
  let leaving = false
  let removed = false
  let unmounted = false
  let lastDone = subtask.value?.done ?? false

  watch(subtask, (item, previous) => {
    if (item) lastDone = item.done
    else if (previous && taskEditorStore.isPendingId(previous.id) && openedSubtaskId.value === previous.id) openedSubtaskId.value = null
  })

  function onContentChange(next: string) {
    const id = targetId.value
    if (taskEditorStore.isPendingId(id)) {
      if (leaving || isDeleting.value) return
      if (!next.trim() || taskEditorStore.updatePendingSubtask(id, {content: next})) content.value = next
      return
    }
    content.value = next
    if (leaving || !next.trim()) return
    pending = next
    clearTimeout(timer)
    timer = setTimeout(flush, WRITE_DELAY_MS)
  }

  function flush(): Promise<boolean> {
    clearTimeout(timer)
    if (pending === null) return queued ? writing : Promise.resolve(true)
    const next = pending
    pending = null
    return enqueue(() => run({content: next}))
  }

  function enqueue(job: () => Promise<boolean>): Promise<boolean> {
    queued++
    writing = writing.then(job).finally(() => queued--)
    return writing
  }

  async function run(updates: {content?: string; done?: boolean}): Promise<boolean> {
    if (removed) return false
    const id = targetId.value
    if (!taskId || unmounted || taskEditorStore.isPendingId(id) || subtasksStore.subtasksOf(taskId).some((item) => item.id === id))
      return updateSubtask(id, updates)

    const text = (updates.content ?? content.value).trim()
    if (!text) return false
    const created = await addSubtask(text, taskId)
    if (!created) return false
    targetId.value = created.id
    if (!unmounted) openedSubtaskId.value = created.id
    return (updates.done ?? lastDone) ? updateSubtask(created.id, {done: true}) : true
  }

  function toggleDone() {
    if (leaving || isDeleting.value) return
    void enqueue(() => run({done: !subtask.value?.done}))
  }

  async function remove(): Promise<boolean> {
    leaving = true
    clearTimeout(timer)
    pending = null
    const deleted = await enqueue(async () => {
      const ok = await removeSubtask(targetId.value)
      removed = ok
      return ok
    })
    if (deleted) openedSubtaskId.value = null
    else leaving = false
    return deleted
  }

  async function makeTask() {
    if (!(await flush())) return null
    if (!(await confirmLeaveIfDirty())) return null
    leaving = true
    const task = await makeSubtask(targetId.value)
    if (!task) {
      leaving = false
      return null
    }
    openedSubtaskId.value = null
    await taskEditorStore.open(task.id)
    return task
  }

  onBeforeUnmount(() => {
    unmounted = true
    void flush()
  })

  return {content, subtask, isDeleting, onContentChange, flush, toggleDone, remove, makeTask}
}
