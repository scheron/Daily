import {computed, onBeforeUnmount, ref, toValue, watch} from "vue"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useSubtaskEditorOpen} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {getTaskTitle} from "@/ui/modules/RightPanel/utils/getTaskTitle"
import {SHORTCUTS_MAP} from "@shared/constants/shortcuts"
import {acceleratorsMatch} from "@shared/utils/shortcuts/acceleratorsMatch"
import {formatEventToAccelerator} from "@shared/utils/shortcuts/formatEventToAccelerator"

import type {Subtask} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

export function useSubtaskItemEdit(subtask: MaybeRefOrGetter<Subtask>) {
  const taskEditorStore = useTaskEditorStore()

  const isEditing = ref(false)
  const draft = ref("")

  const isDeleting = computed(() => taskEditorStore.isPendingSubtaskDeleting(toValue(subtask).id))
  const firstLineIndex = computed(() =>
    Math.max(
      0,
      toValue(subtask)
        .content.split("\n")
        .findIndex((line) => line.trim()),
    ),
  )
  const title = computed(() => getTaskTitle(toValue(subtask).content))

  const isSubtaskEditorOpen = useSubtaskEditorOpen()

  function startEditing() {
    if (isDeleting.value) return
    draft.value = toValue(subtask).content.split("\n")[firstLineIndex.value].trim()
    isEditing.value = true
  }

  function commit(): string | null {
    if (!isEditing.value || isDeleting.value) return null
    const text = draft.value.trim()
    isEditing.value = false
    if (!text) return null
    const lines = toValue(subtask).content.split("\n")
    if (lines[firstLineIndex.value].trim() === text) return null
    lines[firstLineIndex.value] = text
    return lines.join("\n")
  }

  function cancel() {
    if (!isEditing.value) return
    isEditing.value = false
  }

  function commitOnParentSave(event: KeyboardEvent): string | null {
    if (!taskEditorStore.isPendingId(toValue(subtask).id)) return null
    if (!acceleratorsMatch(formatEventToAccelerator(event), SHORTCUTS_MAP["editor:save"].accelerator)) return null
    return commit()
  }

  watch(
    isEditing,
    (editing) => {
      isSubtaskEditorOpen.value = editing
    },
    {flush: "sync", immediate: true},
  )

  onBeforeUnmount(() => {
    isSubtaskEditorOpen.value = false
  })

  return {isEditing, draft, isDeleting, title, startEditing, commit, cancel, commitOnParentSave}
}
