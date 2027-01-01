import {inject, provide} from "vue"

import {useBaseModal} from "@/composables/useBaseModal"
import {isInsideOpenDialog} from "@/utils/ui/isInsideOpenDialog"
import {nestedTarget} from "../nestedTarget"

import type {InjectionKey} from "vue"

const TASK_PREVIEW_DISMISS_KEY: InjectionKey<() => boolean> = Symbol("task-preview-dismiss")

export function provideTaskPreviewDismiss(dismiss: () => boolean) {
  provide(TASK_PREVIEW_DISMISS_KEY, dismiss)
}

export function useNestedEditorEscape() {
  const {stack: modals} = useBaseModal()
  const dismissPreview = inject(TASK_PREVIEW_DISMISS_KEY, null)

  return function onEscape(event: KeyboardEvent) {
    if (event.isComposing || modals.value.length || isInsideOpenDialog(event.target)) return
    if (document.querySelector('[role="listbox"][aria-label="Slash commands"]')) return

    if (dismissPreview?.()) {
      event.preventDefault()
      event.stopPropagation()
      return
    }

    // ProseMirror can consume Escape before it reaches the panel shortcut.
    event.preventDefault()
    event.stopPropagation()
    nestedTarget.value = null
  }
}
