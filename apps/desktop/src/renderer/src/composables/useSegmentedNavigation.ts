import {computed, toValue} from "vue"

import type {MaybeRefOrGetter, Ref} from "vue"

export function useSegmentedNavigation<T extends string>(options: MaybeRefOrGetter<readonly {value: T}[]>, model: Ref<T>) {
  const tabStopIndex = computed(() => {
    const items = toValue(options)
    return Math.max(
      0,
      items.findIndex((option) => option.value === model.value),
    )
  })

  function stepByKey(key: string, currentIndex: number): number | null {
    const items = toValue(options)
    if (items.length === 0) return null

    const arrowSteps: Record<string, number> = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}
    let nextIndex: number | null = null
    if (key in arrowSteps) nextIndex = (currentIndex + arrowSteps[key] + items.length) % items.length
    else if (key === "Home") nextIndex = 0
    else if (key === "End") nextIndex = items.length - 1

    if (nextIndex === null) return null

    model.value = items[nextIndex].value
    return nextIndex
  }

  return {tabStopIndex, stepByKey}
}
