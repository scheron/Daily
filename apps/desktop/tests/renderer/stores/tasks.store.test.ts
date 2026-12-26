// @ts-nocheck
import {DateTime} from "luxon"
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useFilterStore} from "../../../src/renderer/src/stores/filter"
import {useSettingsStore} from "../../../src/renderer/src/stores/settings"
import {useTasksStore} from "../../../src/renderer/src/stores/tasks/tasks.store"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

const TODAY = DateTime.now().toISODate()

const TASK_CHANNELS = [
  "tasks:get-all",
  "tasks:get-one",
  "tasks:create",
  "tasks:update",
  "tasks:delete",
  "tasks:get-deleted",
  "tasks:move-by-order",
  "tasks:move-to-branch",
]

function bridgeForTasks(overrides = {}) {
  return mockBridgeIPC({
    "settings:save": vi.fn().mockResolvedValue(undefined),
    "tasks:get-all": vi.fn().mockResolvedValue([]),
    "tasks:get-one": vi.fn().mockResolvedValue(null),
    "tasks:create": vi.fn().mockResolvedValue({}),
    "tasks:update": vi.fn().mockResolvedValue({}),
    "tasks:delete": vi.fn().mockResolvedValue({}),
    "tasks:get-deleted": vi.fn().mockResolvedValue([]),
    "tasks:move-by-order": vi.fn().mockResolvedValue({}),
    "tasks:move-to-branch": vi.fn().mockResolvedValue({}),
    ...overrides,
  })
}

function makeTask(overrides = {}) {
  return {
    id: "task-1",
    status: "in_progress",
    content: "Test",
    minimized: false,
    orderIndex: 1024,
    scheduled: {date: TODAY, time: "", timezone: "UTC"},
    estimatedTime: 0,
    spentTime: 0,
    branchId: "main",
    tags: [],
    attachments: [],
    createdAt: "2026-03-24T00:00:00.000Z",
    updatedAt: "2026-03-24T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("tasksStore", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForTasks()
    setActivePinia(createPinia())
  })

  async function getStore() {
    const store = useTasksStore()
    await new Promise((r) => setTimeout(r, 0))
    return store
  }

  it.each([undefined, "2099-01-01"])("creates planned work as To Do on %s before persistence resolves", async (date) => {
    const store = await getStore()
    bridge["tasks:create"].mockImplementationOnce(() => new Promise(() => {}))
    store.createTask({content: "Plan", tags: [], date, milestoneId: "release"})
    const created = store.tasks.find((task) => task.content === "Plan")
    expect(created).toMatchObject({status: "todo", scheduled: {date: date ?? store.activeDay}, milestoneId: "release"})
  })

  it.each(["done", "cancelled"])("duplicates %s work as To Do", async (status) => {
    const store = await getStore()
    store.tasks = [makeTask({id: "resolved", status})]
    await store.duplicateTask("resolved")
    expect(bridge["tasks:create"]).toHaveBeenCalledWith(
      expect.objectContaining({content: "Test", status: "todo", scheduled: expect.objectContaining({date: TODAY})}),
    )
    expect(store.tasks.find((task) => task.id !== "resolved").status).toBe("todo")
  })

  it("creates an undated Ready task without optimistically assigning the active day", async () => {
    const store = await getStore()
    const created = await store.createTask({content: "Ready", tags: [], status: "ready_for_agent"})
    expect(created.status).toBe("ready_for_agent")
    expect(created.scheduled).toBeNull()
    expect(bridge["tasks:create"]).toHaveBeenCalledWith(expect.objectContaining({content: "Ready", status: "ready_for_agent", scheduled: null}))
  })

  it("passes the display mode to storage and orders optimistically among mixed Normal neighbours", async () => {
    const store = await getStore()
    store.tasks = [
      makeTask({id: "first", orderIndex: 100}),
      makeTask({id: "anchor", status: "ready_to_merge", orderIndex: 200}),
      makeTask({id: "source", status: "ready_to_merge", orderIndex: 300}),
    ]
    await store.moveTaskByOrder({taskId: "source", targetTaskId: "anchor", activeDate: TODAY, boardMode: "normal"})
    expect(store.findTaskById("source").orderIndex).toBe(150)
    expect(store.findTaskById("source").status).toBe("ready_to_merge")
    expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith(expect.objectContaining({boardMode: "normal"}))
  })

  it("loads tasks and sets isLoaded", async () => {
    bridge["tasks:get-all"].mockResolvedValue([makeTask({id: "t1"})])

    const store = await getStore()
    await store.loadTasks()

    expect(store.isLoaded).toBe(true)
    expect(store.days).toHaveLength(1)
  })

  it("dailyTasksByStatus groups tasks correctly", async () => {
    const tasks = [
      makeTask({id: "1", status: "in_progress", orderIndex: 1}),
      makeTask({id: "2", status: "done", orderIndex: 2}),
      makeTask({id: "3", status: "in_progress", orderIndex: 3}),
      makeTask({id: "4", status: "cancelled", orderIndex: 4}),
    ]
    bridge["tasks:get-all"].mockResolvedValue(tasks)

    const store = await getStore()
    await store.loadTasks()

    expect(store.dailyTasksByStatus.in_progress).toHaveLength(2)
    expect(store.dailyTasksByStatus.done).toHaveLength(1)
    expect(store.dailyTasksByStatus.cancelled).toHaveLength(1)
  })

  it("deleteTask removes the task from state without rereading the collection", async () => {
    const task = makeTask({id: "to-delete"})
    bridge["tasks:get-all"].mockResolvedValue([task])

    const store = await getStore()
    await store.loadTasks()

    expect(store.dailyTasks).toHaveLength(1)

    bridge["tasks:delete"].mockResolvedValueOnce({tasks: {removed: ["to-delete"]}})

    await store.deleteTask("to-delete")

    expect(store.dailyTasks).toHaveLength(0)
  })

  it("createTask honors date, branchId, and status overrides", async () => {
    bridge["tasks:get-all"].mockResolvedValue([])
    const store = await getStore()
    await store.loadTasks()
    store.activeDay = TODAY

    const createdTask = makeTask({id: "task-99", scheduled: {date: "2099-01-01", time: "", timezone: "UTC"}, branchId: "other", status: "done"})
    bridge["tasks:create"].mockResolvedValueOnce({tasks: {upserted: [createdTask]}})

    await store.createTask({
      content: "Future task",
      tags: [],
      estimatedTime: 0,
      date: "2099-01-01",
      branchId: "other",
      status: "done",
    })

    expect(bridge["tasks:create"]).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Future task",
        scheduled: expect.objectContaining({date: "2099-01-01"}),
        branchId: "other",
        status: "done",
      }),
    )
  })

  it("moves a task out of the backlog and back without ever holding it in both lists", async () => {
    const backlogTask = makeTask({id: "b1", status: "backlog", scheduled: null})
    bridge["tasks:get-all"].mockResolvedValue([backlogTask])

    const store = await getStore()
    await store.loadTasks()

    expect(store.backlogTasks.map((t) => t.id)).toContain("b1")
    expect(store.dailyTasks.map((t) => t.id)).not.toContain("b1")

    const activeTask = makeTask({id: "b1", status: "in_progress", scheduled: {date: TODAY, time: "09:00:00", timezone: "UTC"}})
    bridge["tasks:move-by-order"].mockResolvedValueOnce({tasks: {upserted: [activeTask]}})

    await store.moveTaskByOrder({taskId: "b1", targetStatus: "in_progress", targetTaskId: null, position: "before", activeDate: TODAY})

    expect(store.backlogTasks.map((t) => t.id)).not.toContain("b1")
    expect(store.dailyTasks.map((t) => t.id)).toContain("b1")

    bridge["tasks:move-by-order"].mockResolvedValueOnce({tasks: {upserted: [backlogTask]}})

    await store.moveTaskByOrder({taskId: "b1", targetStatus: "backlog", targetTaskId: null, position: "before", activeDate: TODAY})

    expect(store.dailyTasks.map((t) => t.id)).not.toContain("b1")
    expect(store.backlogTasks.map((t) => t.id)).toContain("b1")
  })

  it.each([
    ["ready_for_agent", null],
    ["ready_for_agent", {date: TODAY, time: "09:00", timezone: "UTC"}],
    ["ready_to_merge", {date: TODAY, time: "09:00", timezone: "UTC"}],
  ])("preserves %s and its optional day when duplicating", async (status, scheduled) => {
    const store = await getStore()
    store.tasks = [makeTask({id: "ready", status, scheduled})]
    await store.duplicateTask("ready")
    expect(bridge["tasks:create"]).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Test",
        status,
        scheduled: scheduled ? expect.objectContaining({date: scheduled.date}) : null,
      }),
    )
  })

  it("duplicates a backlog task as dateless, never inventing a day", async () => {
    const original = makeTask({id: "orig", status: "backlog", scheduled: null, content: "no day yet"})
    bridge["tasks:get-all"].mockResolvedValue([original])

    const store = await getStore()
    await store.loadTasks()

    await store.duplicateTask("orig")

    expect(bridge["tasks:create"]).toHaveBeenCalledWith(expect.objectContaining({content: "no day yet", status: "backlog", scheduled: null}))
  })

  it("duplicates a task with its priority", async () => {
    const original = makeTask({id: "orig", status: "in_progress", priority: "urgent", content: "pressing"})
    bridge["tasks:get-all"].mockResolvedValue([original])

    const store = await getStore()
    await store.loadTasks()

    await store.duplicateTask("orig")

    expect(bridge["tasks:create"]).toHaveBeenCalledWith(expect.objectContaining({content: "pressing", priority: "urgent"}))
  })

  it("updateTask cleans the day a task left when a status change sends it to the backlog", async () => {
    const task = makeTask({id: "t1", status: "in_progress"})
    bridge["tasks:get-all"].mockResolvedValue([task])

    const store = await getStore()
    await store.loadTasks()

    expect(store.dailyTasks.map((t) => t.id)).toContain("t1")

    const backlogged = makeTask({id: "t1", status: "backlog", scheduled: null})
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [backlogged]}})

    await store.updateTask("t1", {status: "backlog"})

    expect(store.dailyTasks.map((t) => t.id)).not.toContain("t1")
  })

  it("moves a task to a different day and out of the day it left, on any calendar day", async () => {
    const OTHER = DateTime.fromISO(TODAY).plus({days: 1}).toISODate()
    const task = makeTask({id: "t1", status: "in_progress", scheduled: {date: TODAY, time: "", timezone: "UTC"}})
    bridge["tasks:get-all"].mockResolvedValue([task])

    const store = await getStore()
    await store.loadTasks()

    expect(store.dailyTasks.map((t) => t.id)).toContain("t1")

    const movedTask = makeTask({id: "t1", status: "done", scheduled: {date: OTHER, time: "", timezone: "UTC"}})
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [movedTask]}})

    await store.updateTask("t1", {status: "done", scheduled: movedTask.scheduled})

    expect(store.dailyTasks.map((t) => t.id)).not.toContain("t1")
    expect(store.days.find((d) => d.date === OTHER)?.tasks.map((t) => t.id)).toContain("t1")
  })

  it("updateTask updates the backlog and reports success when a task already in the backlog is edited", async () => {
    const backlogTask = makeTask({id: "b1", status: "backlog", scheduled: null, estimatedTime: 0})
    bridge["tasks:get-all"].mockResolvedValue([backlogTask])

    const store = await getStore()
    await store.loadTasks()

    expect(store.backlogTasks.map((t) => t.id)).toContain("b1")

    const updated = makeTask({id: "b1", status: "backlog", scheduled: null, estimatedTime: 3600})
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [updated]}})

    const isUpdated = await store.updateTask("b1", {estimatedTime: 3600})

    expect(isUpdated).toBe(true)
    expect(store.backlogTasks.find((t) => t.id === "b1")?.estimatedTime).toBe(3600)
  })

  it("optimistically assigns a complete day to undated Ready work and retains its readiness", async () => {
    const store = await getStore()
    store.tasks = [makeTask({id: "ready", status: "ready_for_agent", scheduled: null})]
    bridge["tasks:update"].mockImplementationOnce(() => new Promise(() => {}))
    store.moveTask("ready", TODAY)
    expect(store.findTaskById("ready")).toMatchObject({
      status: "ready_for_agent",
      scheduled: {
        date: TODAY,
        time: expect.stringMatching(/^\d{2}:\d{2}:\d{2}$/),
        timezone: expect.any(String),
      },
    })
  })

  it("moves a dateless backlog task onto the day it is dropped on and out of the backlog", async () => {
    const backlogTask = makeTask({id: "b1", status: "backlog", scheduled: null})
    bridge["tasks:get-all"].mockResolvedValue([backlogTask])

    const store = await getStore()
    await store.loadTasks()
    expect(store.backlogTasks.map((t) => t.id)).toContain("b1")

    const targetDate = "2026-09-20"
    const activeTask = makeTask({id: "b1", status: "in_progress", scheduled: {date: targetDate, time: "09:00:00", timezone: "UTC"}})
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [activeTask]}})

    const moved = await store.moveTask("b1", targetDate)

    expect(moved).toBe(true)
    expect(bridge["tasks:update"]).toHaveBeenCalledWith("b1", {scheduled: {date: targetDate}})
    expect(store.backlogTasks.map((t) => t.id)).not.toContain("b1")
    expect(store.days.find((d) => d.date === targetDate)?.tasks.map((t) => t.id)).toContain("b1")
  })

  it("updateTask shows the edit on the board before the write resolves", async () => {
    bridge["tasks:get-all"].mockResolvedValue([makeTask({id: "t1", content: "Before"})])

    const store = await getStore()
    await store.loadTasks()

    bridge["tasks:update"].mockImplementationOnce(() => new Promise(() => {}))

    store.updateTask("t1", {content: "After"})

    expect(store.dailyTasks.find((t) => t.id === "t1")?.content).toBe("After")
  })

  it("moveTaskByOrder puts a card where it was dropped before the write resolves", async () => {
    bridge["tasks:get-all"].mockResolvedValue([
      makeTask({id: "a", orderIndex: 1024}),
      makeTask({id: "b", orderIndex: 2048}),
      makeTask({id: "c", orderIndex: 3072}),
    ])

    const store = await getStore()
    await store.loadTasks()

    bridge["tasks:move-by-order"].mockImplementationOnce(() => new Promise(() => {}))

    store.moveTaskByOrder({taskId: "c", targetTaskId: "a", targetStatus: "in_progress", position: "before", activeDate: TODAY})

    expect(store.dailyTasksByStatus.in_progress.map((t) => t.id)).toEqual(["c", "a", "b"])
  })

  it("moveTaskByOrder hands the write the flag that places a card among every project", async () => {
    bridge["tasks:get-all"].mockResolvedValue([makeTask({id: "a", orderIndex: 1024}), makeTask({id: "b", branchId: "other", orderIndex: 2048})])

    const store = await getStore()
    await store.loadTasks()

    await store.moveTaskByOrder({
      taskId: "b",
      targetTaskId: "a",
      targetStatus: "in_progress",
      position: "before",
      activeDate: TODAY,
      acrossProjects: true,
    })

    expect(bridge["tasks:move-by-order"]).toHaveBeenCalledWith(expect.objectContaining({taskId: "b", acrossProjects: true}))
  })

  it("updateTask reports failure and leaves the task as it was when the write rejects", async () => {
    bridge["tasks:get-all"].mockResolvedValue([makeTask({id: "t1", content: "Before", estimatedTime: 0})])

    const store = await getStore()
    await store.loadTasks()
    const before = store.tasks.find((t) => t.id === "t1")

    bridge["tasks:update"].mockRejectedValueOnce(new Error("write failed"))

    await expect(store.updateTask("t1", {content: "After", estimatedTime: 3600})).resolves.toBe(false)
    expect(store.tasks.find((t) => t.id === "t1")).toBe(before)
  })

  it("holds a milestone's tasks and reflects them after a write", async () => {
    const milestoneTask = makeTask({id: "m1", milestoneId: "milestone-1", scheduled: null, status: "backlog"})
    bridge["tasks:get-all"].mockResolvedValue([milestoneTask])

    const store = await getStore()
    await store.loadTasks()

    expect(store.tasksByMilestoneId.get("milestone-1")?.map((t) => t.id)).toEqual(["m1"])

    const renamedMilestoneTask = makeTask({id: "m1", milestoneId: "milestone-1", scheduled: null, status: "backlog", content: "Renamed"})
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [renamedMilestoneTask]}})

    await store.updateTask("m1", {content: "Renamed"})

    expect(store.tasksByMilestoneId.get("milestone-1")?.find((t) => t.id === "m1")?.content).toBe("Renamed")
  })
})

describe("the collection lives in memory — phase 4/5 surface", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForTasks()
    setActivePinia(createPinia())
  })

  async function settle() {
    await new Promise((r) => setTimeout(r, 0))
  }

  function totalTaskIpcCalls() {
    return TASK_CHANNELS.reduce((n, channel) => n + bridge[channel].mock.calls.length, 0)
  }

  function clearTaskIpcMocks() {
    for (const channel of TASK_CHANNELS) {
      bridge[channel].mockClear()
    }
  }

  it("switches_TC-1_the_frame_and_milestone_selection_without_any_API_call", async () => {
    bridge["tasks:get-all"].mockResolvedValueOnce([makeTask({id: "t1"})])
    const filterStore = useFilterStore()
    const store = useTasksStore()
    await settle()
    await store.loadTasks()
    clearTaskIpcMocks()

    filterStore.setFrame("milestone")
    filterStore.setActiveMilestone("m1")
    filterStore.setFrame("day")
    filterStore.setActiveMilestone("m1")
    await settle()

    expect(totalTaskIpcCalls()).toBe(0)
  })

  it("toggles_TC-3_a_tag_and_switches_project_without_any_API_call", async () => {
    bridge["tasks:get-all"].mockResolvedValueOnce([makeTask({id: "t1"})])
    const filterStore = useFilterStore()
    const settingsStore = useSettingsStore()
    const store = useTasksStore()
    await settle()
    await store.loadTasks()
    clearTaskIpcMocks()

    filterStore.setActiveTags("tag-1")
    settingsStore.updateSettings({branch: {activeId: "other"}})
    await settle()

    expect(totalTaskIpcCalls()).toBe(0)
  })

  it("edits_TC-5_a_tasks_content_with_exactly_one_write_and_no_read", async () => {
    const task = makeTask({id: "t1", content: "Before"})
    bridge["tasks:get-all"].mockResolvedValueOnce([task])
    const store = useTasksStore()
    await settle()
    await store.loadTasks()
    clearTaskIpcMocks()
    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [{...task, content: "After"}]}})

    await store.updateTask("t1", {content: "After"})

    expect(store.findTaskById("t1")?.content).toBe("After")
    expect(totalTaskIpcCalls()).toBe(1)
    expect(bridge["tasks:update"]).toHaveBeenCalledTimes(1)
  })

  it("creates_TC-11_a_task_that_never_swaps_the_id_it_first_appears_with", async () => {
    bridge["tasks:get-all"].mockResolvedValueOnce([])
    const store = useTasksStore()
    await settle()
    await store.loadTasks()

    let resolveWrite: (value: unknown) => void
    bridge["tasks:create"].mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveWrite = resolve
        }),
    )

    const createPromise = store.createTask({content: "New task", tags: [], estimatedTime: 0})
    await Promise.resolve()
    await Promise.resolve()

    const optimistic = store.tasks.find((t) => t.content === "New task")
    expect(optimistic).toBeTruthy()
    const shownId = optimistic.id

    resolveWrite!({tasks: {upserted: [{...optimistic, id: shownId}]}})
    await createPromise

    const matching = store.tasks.filter((t) => t.content === "New task")
    expect(matching).toHaveLength(1)
    expect(matching[0].id).toBe(shownId)
  })

  it("groups_TC-17_dated_tasks_by_day_in_order_and_excludes_the_backlog", async () => {
    const dated1Later = makeTask({id: "d1-b", status: "done", orderIndex: 2048, scheduled: {date: "2026-09-10", time: "", timezone: "UTC"}})
    const dated1Earlier = makeTask({id: "d1-a", status: "in_progress", orderIndex: 1024, scheduled: {date: "2026-09-10", time: "", timezone: "UTC"}})
    const dated2 = makeTask({id: "d2", status: "in_progress", orderIndex: 1024, scheduled: {date: "2026-09-12", time: "", timezone: "UTC"}})
    const backlog = makeTask({id: "b1", status: "backlog", scheduled: null})
    bridge["tasks:get-all"].mockResolvedValueOnce([dated1Later, dated1Earlier, dated2, backlog])

    const store = useTasksStore()
    await settle()
    await store.loadTasks()

    expect(
      store.days.map((day) => ({
        date: day.date,
        countActive: day.countActive,
        countDone: day.countDone,
        taskIds: day.tasks.map((task) => task.id),
      })),
    ).toEqual([
      {date: "2026-09-10", countActive: 1, countDone: 1, taskIds: ["d1-a", "d1-b"]},
      {date: "2026-09-12", countActive: 1, countDone: 0, taskIds: ["d2"]},
    ])
  })

  it("calls_TC-20_the_full_collection_read_exactly_once_across_startup_and_several_interactions", async () => {
    const tasks = [makeTask({id: "t1"}), makeTask({id: "t2"}), makeTask({id: "t3"})]
    bridge["tasks:get-all"].mockResolvedValueOnce(tasks)
    const filterStore = useFilterStore()
    const store = useTasksStore()
    await settle()

    await store.loadTasks()

    filterStore.setFrame("milestone")
    filterStore.setActiveTags("tag-1")

    bridge["tasks:update"].mockResolvedValue({tasks: {upserted: [{...tasks[0], content: "e1"}]}})
    await store.updateTask("t1", {content: "e1"})
    await store.updateTask("t2", {content: "e2"})
    await store.updateTask("t3", {content: "e3"})

    expect(bridge["tasks:get-all"]).toHaveBeenCalledTimes(1)
  })

  it("rolls_TC-21_back_every_patched_row_and_raises_a_toast_when_the_write_rejects", async () => {
    const task = makeTask({id: "t1", content: "Before"})
    bridge["tasks:get-all"].mockResolvedValueOnce([task])
    const store = useTasksStore()
    await settle()
    await store.loadTasks()

    bridge["tasks:update"].mockRejectedValueOnce(new Error("write failed"))

    await store.updateTask("t1", {content: "After"})

    expect(store.tasks.find((t) => t.id === "t1")?.content).toBe("Before")
    expect(bridge["toast:publish"]).toHaveBeenCalledWith(expect.objectContaining({type: "error"}))
  })
})
