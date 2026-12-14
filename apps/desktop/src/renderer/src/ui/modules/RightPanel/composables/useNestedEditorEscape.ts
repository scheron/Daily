import {useBaseModal} from "@/composables/useBaseModal"
import {isInsideOpenDialog} from "@/utils/ui/isInsideOpenDialog"
import {nestedTarget} from "../nestedTarget"

export function useNestedEditorEscape() {
  const {stack: modals} = useBaseModal()

  return function onEscape(event: KeyboardEvent) {
    if (event.isComposing || modals.value.length || isInsideOpenDialog(event.target)) return
    if (document.querySelector('[role="listbox"][aria-label="Slash commands"]')) return

    // ProseMirror can consume Escape before it reaches the panel shortcut.
    event.preventDefault()
    event.stopPropagation()
    nestedTarget.value = null
  }
}
