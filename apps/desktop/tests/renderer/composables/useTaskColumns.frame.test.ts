import {defineComponent, h, nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it} from "vitest"

import {useTaskColumns} from "@/composables/tasks/useTaskColumns"
import {useFilterStore} from "@/stores/filter"
import {useMilestonesStore} from "@/stores/milestones"
import {useSettingsStore} from "@/stores/settings"
import {useTasksStore} from "@/stores/tasks"
import {enableAutoUnmount, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Task} from "@daily/protocol"

enableAutoUnmount(afterEach)

describe("useTaskColumns — the milestone frame", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  async function setup(seed: Task[]) {
    useSettingsStore()
    await flushPromises()

    useMilestonesStore().milestones = [
      {
        id: "milestone-1",
        branchId: "main",
        name: "Launch",
        description: "",
        targetDate: null,
        orderIndex: 1024,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        deletedAt: null,
      },
    ]

    const tasksStore = useTasksStore()
    tasksStore.tasks = seed

    const filterStore = useFilterStore()
    filterStore.setFrame("milestone")

    let columns!: ReturnType<typeof useTaskColumns>
    mount(
      defineComponent({
        setup() {
          columns = useTaskColumns()
          return () => h("div")
        },
      }),
    )
    await nextTick()

    return {columns, filterStore}
  }

  it("keeps the mixed Normal Backlog chronological in the milestone frame", async () => {
    const {columns} = await setup([
      makeTask({id: "backlog", milestoneId: "milestone-1", status: "backlog", scheduled: null, orderIndex: 300}),
      makeTask({id: "queue", milestoneId: "milestone-1", status: "ready_for_agent", scheduled: null, orderIndex: 100}),
      makeTask({
        id: "earlier",
        milestoneId: "milestone-1",
        status: "ready_for_agent",
        scheduled: {date: "2026-01-01", time: "", timezone: "UTC"},
        orderIndex: 500,
      }),
      makeTask({
        id: "later",
        milestoneId: "milestone-1",
        status: "ready_for_agent",
        scheduled: {date: "2030-01-01", time: "", timezone: "UTC"},
        orderIndex: 1,
      }),
    ])

    expect(columns.tasksByStatus.value.backlog.map((task) => task.id)).toEqual(["queue", "backlog", "earlier", "later"])
  })

  it("shows every task of the active project, with a milestone or without, while no milestone is picked", async () => {
    const {columns} = await setup([
      makeTask({id: "with-milestone", milestoneId: "milestone-1"}),
      makeTask({id: "without-milestone", milestoneId: null}),
      makeTask({id: "backlog", milestoneId: null, status: "backlog", scheduled: null}),
      makeTask({id: "other-project", milestoneId: "milestone-1", branchId: "other"}),
    ])

    const byStatus = columns.tasksByStatus.value
    expect(
      Object.values(byStatus)
        .flat()
        .map((task) => task.id)
        .sort(),
    ).toEqual(["backlog", "with-milestone", "without-milestone"])
  })

  it("shows every status of the active project's tasks without a milestone once no milestone is framed", async () => {
    const {columns, filterStore} = await setup([
      makeTask({id: "with-milestone", milestoneId: "milestone-1"}),
      makeTask({id: "in_progress", milestoneId: null}),
      makeTask({id: "backlog", milestoneId: null, status: "backlog", scheduled: null}),
      makeTask({id: "done-long-ago", milestoneId: null, status: "done", scheduled: {date: "2020-01-01", time: "09:00", timezone: "UTC"}}),
      makeTask({id: "other-project", milestoneId: null, branchId: "other"}),
    ])

    filterStore.toggleNoMilestone()
    await nextTick()

    const byStatus = columns.tasksByStatus.value
    expect(
      Object.values(byStatus)
        .flat()
        .map((task) => task.id)
        .sort(),
    ).toEqual(["backlog", "done-long-ago", "in_progress"])
  })
})
