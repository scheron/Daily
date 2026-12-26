import {computed, toValue} from "vue"

import type {MaybeRefOrGetter} from "vue"

export function useEstimationTime(totalSeconds: MaybeRefOrGetter<number>, onUpdate: (seconds: number) => void) {
  const hours = computed({
    get: () => Math.floor(toValue(totalSeconds) / 3600),
    set: (value) => updateTime(value, minutes.value),
  })
  const minutes = computed({
    get: () => Math.floor((toValue(totalSeconds) % 3600) / 60),
    set: (value) => updateTime(hours.value, value),
  })

  function addMinutes(deltaMinutes: number) {
    onUpdate(toValue(totalSeconds) + deltaMinutes * 60)
  }

  function subtractMinutes(deltaMinutes: number) {
    onUpdate(Math.max(0, toValue(totalSeconds) - deltaMinutes * 60))
  }

  function updateTime(nextHours: number, nextMinutes: number) {
    const current = toValue(totalSeconds)
    const wholeMinutesInSeconds = nextHours * 3600 + nextMinutes * 60
    const seconds = current % 60
    if (wholeMinutesInSeconds === current - seconds) return
    onUpdate(wholeMinutesInSeconds === 0 ? 0 : wholeMinutesInSeconds + seconds)
  }

  return {hours, minutes, addMinutes, subtractMinutes}
}
