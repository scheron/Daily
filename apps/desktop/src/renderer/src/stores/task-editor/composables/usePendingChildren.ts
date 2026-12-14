import {computed, reactive, ref, toValue} from "vue"

import {SingleFlight} from "@daily/std"

import {Storage} from "@/api"
import {toasts} from "@/composables/useToasts"
import {useSubtasksStore} from "@/stores/subtasks"

import type {TaskDraft} from "@/types/taskDraft"
import type {Subtask, Task, TaskComment} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

const PENDING_TASK_ID = "__draft__"
const PENDING_PREFIX = "pending:"

type PendingChildrenContext = {
  draft: MaybeRefOrGetter<TaskDraft | null>
  editorGeneration: () => number
}

export function usePendingChildren(ctx: PendingChildrenContext) {
  const {draft, editorGeneration} = ctx
  const subtaskWrites = reactive(new SingleFlight<Subtask["id"]>())
  const subtasksToDelete = reactive(new Set<Subtask["id"]>())
  let pendingSeq = 0

  const subtasksStore = useSubtasksStore()

  const pendingSubtasks = ref<Subtask[]>([])
  const pendingComments = ref<TaskComment[]>([])
  const writtenSubtasks = ref(new Map<Subtask["id"], Pick<Subtask, "id" | "content" | "done">>())
  const pendingSavedSubtaskIds = computed(() => new Set([...writtenSubtasks.value.values()].map(({id}) => id)))

  const hasPending = computed(() => pendingSubtasks.value.length > 0 || pendingComments.value.length > 0)

  function isPendingId(id: string): boolean {
    return id.startsWith(PENDING_PREFIX)
  }

  function isPendingSubtaskDeleting(id: Subtask["id"]): boolean {
    return subtasksToDelete.has(id) && subtaskWrites.has(id)
  }

  /** Keeps a subtask with a new task's draft; it is written once Save has created the task. */
  function addPendingSubtask(content: string): boolean {
    const text = content.trim()
    if (!text) return false
    const at = new Date().toISOString()
    pendingSubtasks.value = [
      ...pendingSubtasks.value,
      {
        id: `${PENDING_PREFIX}${++pendingSeq}`,
        taskId: PENDING_TASK_ID,
        content: text,
        done: false,
        orderKey: "",
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      },
    ]
    return true
  }

  function updatePendingSubtask(id: Subtask["id"], updates: {content?: string; done?: boolean}): boolean {
    if (!pendingSubtasks.value.some((item) => item.id === id)) return false
    if (isPendingSubtaskDeleting(id)) {
      toasts.error("Wait for subtask deletion to finish before editing")
      return false
    }
    subtasksToDelete.delete(id)
    pendingSubtasks.value = pendingSubtasks.value.map((item) => (item.id === id ? {...item, ...updates} : item))
    return true
  }

  async function removePendingSubtask(id: Subtask["id"]): Promise<boolean> {
    subtasksToDelete.add(id)
    return subtaskWrites.run(id, () => deletePendingSubtask(id)).catch(() => false)
  }

  function forgetPendingSubtask(id: Subtask["id"]) {
    pendingSubtasks.value = pendingSubtasks.value.filter((item) => item.id !== id)
    writtenSubtasks.value.delete(id)
    subtasksToDelete.delete(id)
  }

  async function deletePendingSubtask(id: Subtask["id"]) {
    const written = writtenSubtasks.value.get(id)
    if (written && !(await subtasksStore.removeSubtask(written.id))) return false
    forgetPendingSubtask(id)
    return true
  }

  /** Keeps a comment with a new task's draft; it is written once Save has created the task. */
  function addPendingComment(content: string): boolean {
    const text = content.trim()
    if (!text) return false
    const at = new Date().toISOString()
    pendingComments.value = [
      ...pendingComments.value,
      {
        id: `${PENDING_PREFIX}${++pendingSeq}`,
        taskId: PENDING_TASK_ID,
        branchId: toValue(draft)?.branchId ?? "",
        content: text,
        kind: "manual",
        provider: null,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      },
    ]
    return true
  }

  function updatePendingComment(id: TaskComment["id"], content: string): boolean {
    pendingComments.value = pendingComments.value.map((item) => (item.id === id ? {...item, content} : item))
    return true
  }

  function removePendingComment(id: TaskComment["id"]): boolean {
    pendingComments.value = pendingComments.value.filter((item) => item.id !== id)
    return true
  }

  function clearPending() {
    pendingSubtasks.value = []
    pendingComments.value = []
    writtenSubtasks.value.clear()
    subtasksToDelete.clear()
  }

  async function writePending(taskId: Task["id"]) {
    const currentGeneration = editorGeneration()
    const failedSubtasks = new Set<Subtask["id"]>()
    let failed = 0

    while (currentGeneration === editorGeneration()) {
      const subtask = pendingSubtasks.value.find((item) => !failedSubtasks.has(item.id))
      const comment = subtask ? null : (pendingComments.value[0] ?? null)
      if (!subtask && !comment) break

      try {
        if (subtask) {
          const saved = await subtaskWrites.run(subtask.id, () => writeSubtask(taskId, subtask, currentGeneration))
          if (!saved) failedSubtasks.add(subtask.id)
        } else if (comment) {
          await Storage.createTaskComment(taskId, comment.content)
        }
      } catch (error) {
        if (subtask) failedSubtasks.add(subtask.id)
        failed++
        console.error("Failed to write a pending subtask or comment", error)
      }

      if (comment) removePendingComment(comment.id)
    }

    if (failed) toasts.error(failed === 1 ? "Failed to save a subtask or comment" : `Failed to save ${failed} subtasks and comments`)
    return currentGeneration === editorGeneration() && pendingSubtasks.value.length === 0
  }

  async function writeSubtask(taskId: Task["id"], subtask: Subtask, generation: number) {
    if (subtasksToDelete.has(subtask.id)) return deletePendingSubtask(subtask.id)

    let written = writtenSubtasks.value.get(subtask.id)
    if (!written) {
      const created = (await Storage.createSubtask(taskId, subtask.content)).subtasks?.upserted?.[0]
      if (!created) throw new Error("Storage did not create the subtask")
      written = {id: created.id, content: subtask.content, done: false}
      if (generation !== editorGeneration()) return false
      writtenSubtasks.value.set(subtask.id, written)
    }

    if (subtasksToDelete.has(subtask.id)) return deletePendingSubtask(subtask.id)

    const updates = {
      ...(subtask.content !== written.content ? {content: subtask.content} : {}),
      ...(subtask.done !== written.done ? {done: subtask.done} : {}),
    }
    if (Object.keys(updates).length) {
      const updated = (await Storage.updateSubtask(written.id, updates)).subtasks?.upserted?.[0]
      if (generation !== editorGeneration()) return false
      if (updated) writtenSubtasks.value.set(subtask.id, {...written, ...updates})
      if (subtasksToDelete.has(subtask.id)) return deletePendingSubtask(subtask.id)
      if (!updated) {
        writtenSubtasks.value.delete(subtask.id)
        throw new Error("Storage did not update the subtask")
      }
    }

    if (pendingSubtasks.value.includes(subtask)) forgetPendingSubtask(subtask.id)
    return true
  }

  return {
    pendingSubtasks,
    pendingComments,
    pendingSavedSubtaskIds,
    hasPending,

    isPendingId,
    isPendingSubtaskDeleting,
    addPendingSubtask,
    updatePendingSubtask,
    removePendingSubtask,
    addPendingComment,
    updatePendingComment,
    removePendingComment,
    clearPending,
    writePending,
  }
}
