import {computed, ref, toValue, watch} from "vue"

import {useBatchedResizeObserver} from "@/composables/useBatchedResizeObserver"

import type {MaybeRefOrGetter, Ref} from "vue"

const CLAMP_THRESHOLD_PX = 200

export function useContentClamp(element: MaybeRefOrGetter<HTMLElement | null>, minimizable: MaybeRefOrGetter<boolean>): {shouldClamp: Ref<boolean>} {
  const shouldClamp = ref(false)
  const observedElement = computed(() => (toValue(minimizable) ? toValue(element) : null))

  useBatchedResizeObserver([observedElement], {read: readHeight, write: applyClamp})

  function readHeight(): number {
    return toValue(element)?.scrollHeight ?? 0
  }

  function applyClamp(height: number) {
    shouldClamp.value = toValue(minimizable) && height > CLAMP_THRESHOLD_PX
  }

  watch([() => toValue(element), () => toValue(minimizable)], () => applyClamp(readHeight()), {flush: "sync"})

  return {shouldClamp}
}
