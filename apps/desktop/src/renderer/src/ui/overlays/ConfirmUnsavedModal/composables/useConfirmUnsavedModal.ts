import {withResolvers} from "@daily/std"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTaskEditorStore} from "@/stores/task-editor"
import ConfirmUnsavedModal from "../ConfirmUnsavedModal.vue"

export function useConfirmUnsavedModal({deferDiscard = false} = {}) {
  const taskEditorStore = useTaskEditorStore()

  // A deferred discard can keep the editor open while its previous prompt is still fading out.
  const {show, hide, stack} = useBaseModal(deferDiscard ? undefined : "confirm-unsaved")

  function open(): Promise<boolean> {
    if (!taskEditorStore.isDirty) return Promise.resolve(true)

    const {promise, resolve} = withResolvers<boolean>()
    const canSave = (taskEditorStore.draft?.content.trim().length ?? 0) > 0

    show(ConfirmUnsavedModal, {
      canSave,
      onSave: async () => {
        if (!canSave) return
        if (!(await taskEditorStore.commit())) return
        finish(true)
      },
      onDiscard: () => {
        if (!deferDiscard) taskEditorStore.discard()
        finish(true)
      },
      onCancel: () => finish(false),
      onClose: () => finish(false),
    })
    const id = deferDiscard ? stack.value.at(-1)?.id : undefined

    return promise

    function finish(confirmed: boolean) {
      hide(id)
      resolve(confirmed)
    }
  }

  return {open}
}
