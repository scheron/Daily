import {toValue} from "vue"
import {useEventListener} from "@vueuse/core"

import {ASSISTANT_TASK_URL_PREFIX} from "@shared/constants/assistant"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"

import type {Task} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

type TaskChipPreviewHandlers = {
  show: (taskId: Task["id"], event: PointerEvent | FocusEvent, anchor: HTMLElement) => void
  leave: (event: PointerEvent | FocusEvent, anchor: HTMLElement) => void
  includeTaskLinks?: boolean
}

/** Delegates pointer hover and keyboard focus preview events from task chips (and optional task links) within a container. */
export function watchTaskChipPreview(
  container: MaybeRefOrGetter<HTMLElement | null>,
  handlers: MaybeRefOrGetter<TaskChipPreviewHandlers>,
) {
  function onEnter(event: PointerEvent | FocusEvent) {
    const anchor = findAnchor(event.target)
    if (!anchor) return
    if (event.relatedTarget instanceof Node && anchor.element.contains(event.relatedTarget)) return
    toValue(handlers).show(anchor.taskId, event, anchor.element)
  }

  function onLeave(event: PointerEvent | FocusEvent) {
    const anchor = findAnchor(event.target)
    if (!anchor) return
    if (event.relatedTarget instanceof Node && anchor.element.contains(event.relatedTarget)) return
    toValue(handlers).leave(event, anchor.element)
  }

  function findAnchor(target: EventTarget | null): {element: HTMLElement; taskId: Task["id"]} | null {
    const root = toValue(container)
    if (!root || !(target instanceof Element)) return null

    const chip = target.closest<HTMLElement>("[data-task-chip]")
    if (chip && root.contains(chip)) {
      const taskId = chip.dataset.taskChip
      return taskId && isAssistantTaskId(taskId) ? {element: chip, taskId} : null
    }

    if (!toValue(handlers).includeTaskLinks) return null

    const link = target.closest<HTMLAnchorElement>(`a[href^="${ASSISTANT_TASK_URL_PREFIX}"]`)
    if (!link || !root.contains(link)) return null
    const taskId = link.getAttribute("href")?.slice(ASSISTANT_TASK_URL_PREFIX.length) ?? ""
    return isAssistantTaskId(taskId) ? {element: link, taskId} : null
  }

  useEventListener(container, "pointerover", onEnter)
  useEventListener(container, "pointerout", onLeave)
  useEventListener(container, "focusin", onEnter)
  useEventListener(container, "focusout", onLeave)
}
