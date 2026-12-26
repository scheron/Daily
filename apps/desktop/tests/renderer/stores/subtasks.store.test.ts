// @ts-nocheck
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {useSubtasksStore} from "../../../src/renderer/src/stores/subtasks"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

function makeSubtask(id, taskId, overrides = {}) {
  return {
    id,
    taskId,
    content: id,
    done: false,
    orderKey: id,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

async function flushCounts() {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe("useSubtasksStore", () => {
  let bridge

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:get-counts": vi.fn().mockResolvedValue({}),
      "subtasks:create": vi.fn(),
      "subtasks:update": vi.fn(),
      "subtasks:delete": vi.fn(),
      "subtasks:make-task": vi.fn(),
    })
    setActivePinia(createPinia())
  })

  it("reads_a_tasks_subtasks_once", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("a", "t1")])

    expect(store.subtasksOf("t1")).toEqual([])

    await store.loadSubtasks("t1")
    await store.loadSubtasks("t1")

    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["a"])
    expect(bridge["subtasks:get-by-task"]).toHaveBeenCalledTimes(1)
  })

  it("lists_subtasks_by_their_order_key_whatever_order_they_arrived_in", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("c", "t1"), makeSubtask("a", "t1")])
    await store.loadSubtasks("t1")

    store.applyBroadcast({subtasks: {upserted: [makeSubtask("moved", "t1", {orderKey: "b"})]}})

    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["a", "moved", "c"])
  })

  it("applies_the_changeset_each_write_answers_with_and_changes_nothing_for_an_empty_one", async () => {
    const store = useSubtasksStore()
    await store.loadSubtasks("t1")

    bridge["subtasks:create"].mockResolvedValue({subtasks: {upserted: [makeSubtask("s1", "t1")]}})
    expect((await store.addSubtask("t1", "s1"))?.id).toBe("s1")

    bridge["subtasks:update"].mockResolvedValue({subtasks: {upserted: [makeSubtask("s1", "t1", {done: true})]}})
    await store.updateSubtask("s1", {done: true})
    expect(store.subtasksOf("t1")[0].done).toBe(true)

    bridge["subtasks:delete"].mockResolvedValue({subtasks: {removed: ["s1"]}})
    await store.removeSubtask("s1")
    expect(store.subtasksOf("t1")).toEqual([])

    bridge["subtasks:create"].mockResolvedValue({})
    expect(await store.addSubtask("t1", "   ")).toBe(null)
    expect(store.subtasksOf("t1")).toEqual([])
  })

  it("reports_a_failed_write_without_changing_the_list", async () => {
    const store = useSubtasksStore()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("s1", "t1")])
    await store.loadSubtasks("t1")

    bridge["subtasks:update"].mockRejectedValue(new Error("main is down"))

    try {
      expect(await store.updateSubtask("s1", {done: true})).toBe(false)
      expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1"])
      expect(bridge["toast:publish"]).toHaveBeenCalledWith(expect.objectContaining({type: "error"}))
    } finally {
      consoleError.mockRestore()
    }
  })

  it("folds_a_broadcast_into_a_task_it_holds_and_drops_rows_of_one_never_read", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("s1", "t1")])
    await store.loadSubtasks("t1")

    store.applyBroadcast({subtasks: {upserted: [makeSubtask("s2", "t1"), makeSubtask("x", "never-opened")]}})
    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1", "s2"])
    expect(store.subtasksOf("never-opened")).toEqual([])

    store.applyBroadcast({subtasks: {removed: ["s1"]}})
    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s2"])
  })

  it("keeps_the_subtasks_of_a_task_that_was_only_soft_deleted_so_a_restore_finds_them", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("s1", "t1")])
    await store.loadSubtasks("t1")

    store.applyBroadcast({tasks: {removed: ["t1"]}})

    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1"])
  })

  it("reports_done_over_total_per_task_and_null_for_a_task_with_none", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-counts"].mockResolvedValue({t1: {done: 1, total: 2}})

    await store.loadSubtaskCounts()

    expect(store.countOf("t1")).toEqual({done: 1, total: 2})
    expect(store.countOf("t2")).toBeNull()
    expect(bridge["subtasks:get-by-task"]).not.toHaveBeenCalled()
  })

  it("recounts_when_a_broadcast_names_a_subtask_even_one_of_a_task_never_read_and_otherwise_leaves_the_counts_alone", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-counts"].mockResolvedValue({t1: {done: 0, total: 1}})
    await store.loadSubtaskCounts()

    store.applyBroadcast({subtasks: {upserted: [makeSubtask("s1", "t1")]}})
    await flushCounts()
    expect(bridge["subtasks:get-counts"]).toHaveBeenCalledTimes(2)
    expect(store.countOf("t1")).toEqual({done: 0, total: 1})

    store.applyBroadcast({subtasks: {removed: ["s1"]}})
    await flushCounts()
    expect(bridge["subtasks:get-counts"]).toHaveBeenCalledTimes(3)

    store.applyBroadcast({tasks: {upserted: []}})
    await flushCounts()
    expect(bridge["subtasks:get-counts"]).toHaveBeenCalledTimes(3)
  })

  it("never_asks_for_counts_in_a_window_that_did_not_load_them", async () => {
    const store = useSubtasksStore()

    store.applyBroadcast({subtasks: {upserted: [makeSubtask("s1", "t1")]}})
    await flushCounts()

    expect(bridge["subtasks:get-counts"]).not.toHaveBeenCalled()
  })

  it("breaks_a_tie_between_equal_order_keys_by_id_the_way_storage_does", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("b", "t1", {orderKey: "k"})])
    await store.loadSubtasks("t1")

    store.applyBroadcast({subtasks: {upserted: [makeSubtask("a", "t1", {orderKey: "k"})]}})

    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["a", "b"])
  })

  it("makes_a_task_in_one_call_and_leaves_the_list_to_the_broadcast", async () => {
    const store = useSubtasksStore()
    bridge["subtasks:get-by-task"].mockResolvedValue([makeSubtask("s1", "t1")])
    await store.loadSubtasks("t1")
    bridge["subtasks:make-task"].mockResolvedValue({id: "new-task"})

    expect(await store.makeTask("s1")).toEqual({id: "new-task"})
    expect(bridge["subtasks:make-task"]).toHaveBeenCalledWith("s1")
    expect(store.subtasksOf("t1")).toHaveLength(1)

    store.applyBroadcast({subtasks: {removed: ["s1"]}})
    expect(store.subtasksOf("t1")).toEqual([])
  })

  it("shares_an_in_flight_load_across_concurrent_callers_for_the_same_task", async () => {
    const store = useSubtasksStore()
    let resolveLoad
    bridge["subtasks:get-by-task"].mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLoad = resolve
      }),
    )

    let firstSettled = false
    let secondSettled = false
    const first = store.loadSubtasks("t1").then(() => {
      firstSettled = true
    })
    const second = store.loadSubtasks("t1").then(() => {
      secondSettled = true
    })

    await flushCounts()
    expect(bridge["subtasks:get-by-task"]).toHaveBeenCalledTimes(1)
    expect(firstSettled).toBe(false)
    expect(secondSettled).toBe(false)

    resolveLoad([makeSubtask("s1", "t1")])
    await Promise.all([first, second])

    expect(firstSettled).toBe(true)
    expect(secondSettled).toBe(true)
    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1"])
  })

  it("rejects_all_concurrent_callers_on_failure_and_allows_a_later_retry", async () => {
    const store = useSubtasksStore()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    let rejectLoad
    bridge["subtasks:get-by-task"].mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectLoad = reject
      }),
    )

    try {
      const first = store.loadSubtasks("t1")
      const second = store.loadSubtasks("t1")

      rejectLoad(new Error("ipc down"))
      await expect(first).rejects.toThrow("ipc down")
      await expect(second).rejects.toThrow("ipc down")

      bridge["subtasks:get-by-task"].mockResolvedValueOnce([makeSubtask("s1", "t1")])
      await store.loadSubtasks("t1")

      expect(bridge["subtasks:get-by-task"]).toHaveBeenCalledTimes(2)
      expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1"])
    } finally {
      consoleError.mockRestore()
    }
  })

  it("keeps_in_flight_loads_for_different_tasks_independent", async () => {
    const store = useSubtasksStore()
    let resolveFirst
    bridge["subtasks:get-by-task"].mockImplementation((taskId) => {
      if (taskId === "t1") {
        return new Promise((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve([makeSubtask("s2", "t2")])
    })

    const first = store.loadSubtasks("t1")
    await store.loadSubtasks("t2")

    expect(store.subtasksOf("t2").map((s) => s.id)).toEqual(["s2"])
    expect(store.subtasksOf("t1")).toEqual([])

    resolveFirst([makeSubtask("s1", "t1")])
    await first
    expect(store.subtasksOf("t1").map((s) => s.id)).toEqual(["s1"])
  })
})
