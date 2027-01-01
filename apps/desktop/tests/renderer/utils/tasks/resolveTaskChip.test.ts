import {describe, expect, it} from "vitest"

import {resolveTaskChip} from "@/utils/tasks/resolveTaskChip"
import {makeTask} from "../../../helpers/taskFixtures"

const LIVE_ID = "DT-tgYAT0g33lAVOWNooneHz"

describe("resolveTaskChip", () => {
  it("resolves a live DT- task ID into status icon, label and 6-character hash", () => {
    const task = makeTask({id: LIVE_ID, status: "in_progress"})

    expect(resolveTaskChip(LIVE_ID, (id) => (id === LIVE_ID ? task : null))).toEqual({
      id: LIVE_ID,
      hash: "ooneHz",
      status: "in_progress",
      icon: "fire",
      label: "In Progress",
    })
  })

  it("returns null for soft-deleted tasks", () => {
    const deleted = makeTask({id: LIVE_ID, deletedAt: "2026-01-02T00:00:00.000Z"})

    expect(resolveTaskChip(LIVE_ID, () => deleted)).toBeNull()
  })

  it("returns null for unknown task IDs", () => {
    expect(resolveTaskChip(LIVE_ID, () => null)).toBeNull()
  })

  it("rejects legacy unprefixed and malformed IDs without querying tasks", () => {
    const task = makeTask({id: "tgYAT0g33lAVOWNooneHz"})

    expect(resolveTaskChip("tgYAT0g33lAVOWNooneHz", () => task)).toBeNull()
    expect(resolveTaskChip("DT-short", () => task)).toBeNull()
  })
})
