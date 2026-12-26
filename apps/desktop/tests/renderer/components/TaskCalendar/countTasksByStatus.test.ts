import {describe, expect, it} from "vitest"

import {countTasksByStatus} from "@/ui/common/(calendars)/TaskCalendar/utils/countTasksByStatus"
import {makeTask} from "../../../helpers/taskFixtures"

import type {TaskStatus} from "@daily/protocol"

describe("countTasksByStatus", () => {
  const sampleStatuses: TaskStatus[] = ["todo", "ready_for_agent", "ready_to_merge", "in_progress", "done", "cancelled"]
  const sampleTasks = sampleStatuses.map((status, index) => makeTask({id: String(index), status, orderIndex: index}))

  it("keeps all seven statuses separate in agents board mode", () => {
    expect(countTasksByStatus(sampleTasks, "agents")).toEqual({
      backlog: 0,
      todo: 1,
      ready_for_agent: 1,
      in_progress: 1,
      ready_to_merge: 1,
      done: 1,
      cancelled: 1,
    })
  })

  it("groups ready_for_agent into backlog and ready_to_merge into in_progress in normal board mode", () => {
    expect(countTasksByStatus(sampleTasks, "normal")).toEqual({
      backlog: 1,
      todo: 1,
      ready_for_agent: 0,
      in_progress: 2,
      ready_to_merge: 0,
      done: 1,
      cancelled: 1,
    })
  })
})
