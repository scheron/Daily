import {computed, onBeforeUnmount, ref, watch} from "vue"

import {useTaskCommentsStore} from "@/stores/task-comments"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTaskComments} from "@/ui/modules/RightPanel/composables/useTaskComments"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"

import type {TaskComment} from "@daily/protocol"

const WRITE_DELAY_MS = 400

export function useCommentWrite(commentId: TaskComment["id"]) {
  let pending: (() => Promise<boolean>) | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let writing: Promise<boolean> = Promise.resolve(true)
  let leaving = false
  let removed = false
  let revision = 0

  const taskEditorStore = useTaskEditorStore()
  const taskCommentsStore = useTaskCommentsStore()
  const target = nestedTarget.value
  const targetId = commentId
  const taskId = taskEditorStore.editingTaskId
  const isPending = taskEditorStore.isNew

  const content = ref(findComment()?.content ?? "")

  const comment = computed(findComment)

  const {prepareCommentEdit, removeComment} = useTaskComments()

  function findComment() {
    const thread = isPending ? taskEditorStore.pendingComments : taskId ? taskCommentsStore.commentsOf(taskId) : []
    return thread.find((item) => item.id === targetId)
  }

  function back() {
    void flush()
    nestedTarget.value = null
  }

  async function remove() {
    leaving = true
    clearTimeout(timer)
    await writing
    const deleted = await removeComment(targetId)
    if (!deleted) {
      leaving = false
      void flush()
    } else {
      pending = null
      if (nestedTarget.value === target) nestedTarget.value = null
    }
  }

  function onContentChange(next: string) {
    content.value = next
    if (removed || !next.trim()) return
    revision++
    const edit = prepareCommentEdit(targetId, next)
    if (isPending) return
    pending = edit
    clearTimeout(timer)
    if (!leaving) timer = setTimeout(flush, WRITE_DELAY_MS)
  }

  function flush(): Promise<boolean> {
    clearTimeout(timer)
    if (leaving || pending === null) return writing
    const write = pending
    const version = revision
    pending = null
    writing = writing.then(async () => {
      if (removed) return false
      const saved = await write()
      if (!saved && !removed && revision === version && pending === null) pending = write
      return saved
    })
    return writing
  }

  watch(
    comment,
    (item) => {
      if (item) return
      removed = true
      clearTimeout(timer)
      pending = null
      if (nestedTarget.value === target) nestedTarget.value = null
    },
    {flush: "sync", immediate: true},
  )

  onBeforeUnmount(() => void flush())

  return {content, onContentChange, flush, back, remove}
}
