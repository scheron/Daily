import {computed, shallowRef, toValue, watch} from "vue"
import {getActivePinia} from "pinia"

import {STANDALONE_ASSISTANT_TASK_ID_REGEX} from "@shared/constants/regex"
import {useTasksStore} from "@/stores/tasks"
import {renderMarkdownPreview} from "@/utils/markdown/renderMarkdownPreview"
import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"

import type {TaskChipData} from "@/types/tasks"
import type {MarkdownPreviewOptions} from "@/utils/markdown/renderMarkdownPreview"
import type {Task} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

type UseMarkdownPreviewOptions = Omit<MarkdownPreviewOptions, "resolveTaskChip"> & {
  taskChips?: boolean
}

export function useMarkdownPreview(
  containerRef: MaybeRefOrGetter<HTMLElement | null>,
  content: MaybeRefOrGetter<string>,
  options: MaybeRefOrGetter<UseMarkdownPreviewOptions>,
) {
  const tasksStore = getActivePinia() ? useTasksStore() : null

  const contentElementRef = shallowRef<HTMLElement | null>(null)

  const chipSnapshot = computed(() => {
    const current = toValue(options)
    if (!current.taskChips || !tasksStore) return null

    const source = toValue(content)
    const map = new Map<Task["id"], TaskChipData>()
    for (const match of source.matchAll(STANDALONE_ASSISTANT_TASK_ID_REGEX)) {
      const id = match[0]
      if (map.has(id)) continue
      const chip = resolveTaskChip(id, tasksStore.findTaskById)
      if (chip) map.set(id, chip)
    }
    return map
  })

  const chipKey = computed(() => {
    const snapshot = chipSnapshot.value
    if (!snapshot) return ""
    return Array.from(snapshot.values(), (chip) => `${chip.id}:${chip.status}`).join("|")
  })

  watch(
    [() => toValue(containerRef), () => toValue(content), () => toValue(options), chipKey],
    ([container, source, previewOptions], _, onCleanup) => {
      if (!container) {
        contentElementRef.value = null
        return
      }

      const snapshot = chipSnapshot.value
      const renderOptions: MarkdownPreviewOptions = snapshot
        ? {
            ...previewOptions,
            resolveTaskChip(taskId) {
              return snapshot.get(taskId) ?? null
            },
          }
        : previewOptions

      let active = true
      onCleanup(() => {
        active = false
      })
      render(container)

      function render(target: HTMLElement) {
        const preview = renderMarkdownPreview(source, renderOptions)
        target.replaceChildren(preview.element)
        contentElementRef.value = preview.element.querySelector(".markdown-preview-content")
        void preview.languagesLoaded?.then(() => {
          if (active) render(target)
        })
      }
    },
    {immediate: true},
  )

  return contentElementRef
}
