import {computed, onBeforeUnmount, shallowRef, toRef, toValue} from "vue"
import {useEventListener} from "@vueuse/core"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTasksStore} from "@/stores/tasks"
import {autoUpdate, flip, hide, offset, shift, size, useFloating} from "@floating-ui/vue"

import type {Task} from "@daily/protocol"
import type {Placement} from "@floating-ui/vue"
import type {MaybeRefOrGetter} from "vue"
import type {TaskPreviewPlacement} from "../types"

export function useTaskPreview(
  previewElement: MaybeRefOrGetter<HTMLElement | null>,
  alignment: MaybeRefOrGetter<HTMLElement | null>,
  placement: MaybeRefOrGetter<TaskPreviewPlacement>,
) {
  const gutter = 8
  const maxHeight = 592
  let pendingAnchor: HTMLElement | null = null
  let showTimer: number | undefined
  let hideTimer: number | undefined

  const tasksStore = useTasksStore()
  const {stack: modals} = useBaseModal()

  const previewRef = toRef(() => toValue(previewElement))
  const active = shallowRef<{taskId: Task["id"]; anchor: HTMLElement} | null>(null)

  const anchor = computed(() => active.value?.anchor ?? null)
  const previewTask = computed(() => {
    if (!active.value) return null
    const task = tasksStore.findTaskById(active.value.taskId)
    return task && !task.deletedAt ? task : null
  })

  const {floatingStyles, isPositioned, middlewareData} = useFloating(anchor, previewRef, {
    open: computed(() => active.value !== null),
    strategy: "fixed",
    placement,
    middleware: [
      offset(({placement, rects}) => {
        const panel = toValue(alignment)?.getBoundingClientRect()
        if (placement === "top-end" && panel) return Math.max(gutter, rects.reference.y - panel.top + gutter)
        if (placement !== "left" || !panel || panel.left < rects.floating.width + gutter * 2) return gutter
        return rects.reference.x - panel.left + gutter
      }),
      flip(({initialPlacement}) => ({
        crossAxis: false,
        fallbackPlacements: fallbackPlacementsFor(initialPlacement),
        padding: gutter,
      })),
      shift({padding: gutter}),
      size({
        padding: gutter,
        apply({availableHeight, elements}) {
          elements.floating.style.maxHeight = `${Math.max(0, Math.min(maxHeight, Math.floor(availableHeight)))}px`
        },
      }),
      hide(),
    ],
    whileElementsMounted: autoUpdate,
  })

  const isPreviewVisible = computed(() => !!previewTask.value && isPositioned.value && !middlewareData.value.hide?.referenceHidden)

  useEventListener(document, "keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || modals.value.length > 0) return
    if (isPreviewVisible.value) event.preventDefault()
    hidePreview()
  })

  useEventListener(document, "pointerdown", (event) => {
    if (!(event.target instanceof Node) || !previewRef.value?.contains(event.target)) hidePreview()
  })

  function showPreview(taskId: Task["id"], event: PointerEvent | FocusEvent, anchorElement?: HTMLElement) {
    const target = anchorElement ?? event.currentTarget
    if (!(target instanceof HTMLElement)) return
    if (event instanceof PointerEvent && event.pointerType === "touch") return
    const isFocus = event.type === "focus" || event.type === "focusin"
    if (isFocus && !target.matches(":focus-visible")) return

    cancelShow()
    if (anchor.value === target && active.value?.taskId === taskId) {
      holdPreview()
      return
    }

    if (isFocus) {
      holdPreview()
      previewRef.value?.style.removeProperty("max-height")
      active.value = {taskId, anchor: target}
      return
    }

    if (active.value) scheduleHide()
    pendingAnchor = target
    showTimer = window.setTimeout(() => {
      pendingAnchor = null
      holdPreview()
      if (target.isConnected) {
        previewRef.value?.style.removeProperty("max-height")
        active.value = {taskId, anchor: target}
      }
    }, 350)
  }

  function leavePreview(event: PointerEvent | FocusEvent, anchorElement?: HTMLElement) {
    const target = anchorElement ?? event.currentTarget
    if (target === pendingAnchor) cancelShow()
    if (target === anchor.value) scheduleHide()
  }

  function holdPreview() {
    window.clearTimeout(hideTimer)
  }

  function scheduleHide() {
    holdPreview()
    hideTimer = window.setTimeout(() => {
      active.value = null
    }, 300)
  }

  function hidePreview() {
    cancelShow()
    holdPreview()
    active.value = null
  }

  function cancelShow() {
    window.clearTimeout(showTimer)
    pendingAnchor = null
  }

  onBeforeUnmount(hidePreview)

  return {previewTask, isPreviewVisible, floatingStyles, showPreview, leavePreview, holdPreview, scheduleHide, hidePreview}
}

function fallbackPlacementsFor(initialPlacement: Placement): Placement[] {
  if (initialPlacement === "left") return ["top", "bottom", "right"]
  if (initialPlacement === "top") return ["bottom"]
  return ["left", "bottom-end", "right"]
}
