import {ref} from "vue"
import {expect, it} from "vitest"

import {usePlannedDateDraft} from "@/ui/overlays/SearchModal/composables/usePlannedDateDraft"

import type {PlannedDateFilter} from "@daily/protocol"

it("preserves the applied date when a partially picked range is dismissed", () => {
  const plannedDate = ref<PlannedDateFilter>({kind: "date", date: "2026-12-16"})
  const draft = usePlannedDateDraft(plannedDate)

  draft.begin("range")
  expect(draft.pick("2026-12-20")).toBe(false)
  expect(draft.pick("2026-12-19")).toBe(false)
  expect(draft.error.value).toBeTruthy()
  expect(plannedDate.value).toEqual({kind: "date", date: "2026-12-16"})

  draft.cancel()
  draft.begin("range")
  expect(draft.error.value).toBeNull()
  expect(draft.pick("2026-12-18")).toBe(false)
  expect(draft.pick("2026-12-18")).toBe(true)
  expect(plannedDate.value).toEqual({kind: "range", start: "2026-12-18", end: "2026-12-18"})
})
