import {computed, ref} from "vue"

import type {ISODate, PlannedDateFilter} from "@daily/protocol"
import type {Ref} from "vue"

export function usePlannedDateDraft(plannedDate: Ref<PlannedDateFilter>) {
  const mode = ref<"date" | "range" | null>(null)
  const start = ref<ISODate | null>(null)
  const error = ref<string | null>(null)

  const selectedDate = computed(() => {
    if (start.value) return start.value
    const applied = plannedDate.value
    if (mode.value === "date" && applied.kind === "date") return applied.date
    if (mode.value === "range" && applied.kind === "range") return applied.start
    return null
  })

  function begin(kind: "date" | "range") {
    mode.value = kind
    start.value = null
    error.value = null
  }

  function pick(date: ISODate): boolean {
    if (mode.value === "date") {
      plannedDate.value = {kind: "date", date}
      return true
    }

    if (mode.value !== "range") return false
    if (!start.value) {
      start.value = date
      return false
    }

    if (date < start.value) {
      error.value = "End date must be on or after the start date."
      return false
    }

    plannedDate.value = {kind: "range", start: start.value, end: date}
    return true
  }

  function cancel() {
    mode.value = null
    start.value = null
    error.value = null
  }

  return {mode, selectedDate, error, begin, pick, cancel}
}
