import {defineComponent, h} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, onTestFinished, vi} from "vitest"

import {useSubtasksStore} from "@/stores/subtasks"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useSubtaskWrite} from "@/ui/modules/RightPanel/{fragments}/SubtaskView/composables/useSubtaskWrite"
import {openedSubtaskId} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask as makeBaseSubtask, makeTask} from "../../../helpers/taskFixtures"

import type {Subtask} from "@daily/protocol"

vi.mock("@/composables/useToasts", () => ({toasts: {error: vi.fn(), success: vi.fn()}}))

function makeSubtask(id: string, overrides: Partial<Subtask> = {}): Subtask {
  return makeBaseSubtask({
    id,
    taskId: "task-1",
    content: `subtask ${id}`,
    orderKey: id,
    ...overrides,
  })
}

function mountSubtaskWrite(subtaskId: Subtask["id"]) {
  let write!: ReturnType<typeof useSubtaskWrite>
  const wrapper = mount(
    defineComponent({
      setup() {
        write = useSubtaskWrite(subtaskId)
        return () => h("div")
      },
    }),
  )
  onTestFinished(() => wrapper.unmount())
  return {write, wrapper}
}

describe("useSubtaskWrite", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    openedSubtaskId.value = null
  })

  afterEach(async () => {
    openedSubtaskId.value = null
    if (vi.isFakeTimers()) {
      await vi.runOnlyPendingTimersAsync()
      vi.useRealTimers()
    }
    vi.restoreAllMocks()
  })

  async function setup(list: Subtask[], overrides: Record<string, unknown> = {}) {
    const bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id: string) => makeTask({id, scheduled: null})),
      "subtasks:get-by-task": vi.fn(async (id: string) => (id === "task-1" ? list : [])),
      "subtasks:create": vi.fn().mockResolvedValue({}),
      "subtasks:update": vi.fn().mockResolvedValue({}),
      "subtasks:delete": vi.fn().mockResolvedValue({}),
      "subtasks:make-task": vi.fn().mockResolvedValue(null),
      ...overrides,
    })
    const editor = useTaskEditorStore()
    const subtasksStore = useSubtasksStore()
    await editor.open("task-1")
    await subtasksStore.loadSubtasks("task-1")
    await flushPromises()
    const {write, wrapper} = mountSubtaskWrite("a")
    await flushPromises()
    return {bridge, editor, subtasksStore, write, wrapper}
  }

  it("blocks pending subtask edits during a deletion retry and saves edits after it fails [task-editor#subtask-draft]", async () => {
    vi.useRealTimers()
    const child = makeBaseSubtask({content: "Child"})
    const retrying = Promise.withResolvers<never>()
    const bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:create": vi.fn().mockResolvedValue({subtasks: {upserted: [child]}}),
      "subtasks:update": vi
        .fn()
        .mockRejectedValueOnce(new Error("Completion failed"))
        .mockResolvedValue({subtasks: {upserted: [{...child, content: "Revised", done: true}]}}),
      "subtasks:delete": vi
        .fn()
        .mockRejectedValueOnce(new Error("Delete failed"))
        .mockImplementationOnce(() => retrying.promise)
        .mockResolvedValue({subtasks: {removed: [child.id]}}),
    })
    vi.spyOn(useTasksStore(), "createTask").mockResolvedValue(makeTask({id: child.taskId}))
    const store = useTaskEditorStore()
    store.openNew({branchId: "main", milestoneId: null})
    store.patch({content: "Parent"})
    store.addPendingSubtask(child.content)
    const id = store.pendingSubtasks[0].id
    store.updatePendingSubtask(id, {done: true})
    expect(await store.commit()).toBe(false)
    expect(await store.removePendingSubtask(id)).toBe(false)

    const {write} = mountSubtaskWrite(id)
    const save = store.commit()
    await vi.waitFor(() => expect(bridge["subtasks:delete"]).toHaveBeenCalledTimes(2))
    expect(write.isDeleting.value).toBe(true)
    write.onContentChange("Typed while deleting")
    await write.flush()
    const contentWhileDeleting = write.content.value
    retrying.reject(new Error("Retry failed"))
    expect(await save).toBe(false)

    expect(contentWhileDeleting).toBe("Child")
    expect(write.isDeleting.value).toBe(false)
    write.onContentChange("Revised")
    expect(await write.flush()).toBe(true)
    expect(store.pendingSubtasks[0].content).toBe("Revised")
    expect(await store.commit()).toBe(true)
    expect(bridge["subtasks:update"]).toHaveBeenLastCalledWith(child.id, {content: "Revised", done: true})
    expect(bridge["subtasks:delete"]).toHaveBeenCalledTimes(2)
  })

  it("recreates a subtask deleted elsewhere with the next write and follows it", async () => {
    const {bridge, subtasksStore, write} = await setup([makeSubtask("a")])
    bridge["subtasks:create"].mockImplementation(async () => {
      subtasksStore.applyBroadcast({subtasks: {upserted: [makeSubtask("b", {content: "typed after"})]}})
      return {subtasks: {upserted: [makeSubtask("b", {content: "typed after"})]}}
    })
    subtasksStore.applyBroadcast({subtasks: {removed: ["a"]}})
    await flushPromises()

    write.onContentChange("typed after")
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()

    expect(bridge["subtasks:create"]).toHaveBeenCalledWith("task-1", "typed after")
    expect(bridge["subtasks:update"]).not.toHaveBeenCalled()
    expect(openedSubtaskId.value).toBe("b")
  })

  it("flushes typed content before promoting to a task and opens the created task", async () => {
    const promoted = makeTask({id: "promoted-task", content: "typed just now", scheduled: null})
    const {bridge, editor, write} = await setup([makeSubtask("a")], {
      "subtasks:make-task": vi.fn().mockResolvedValue(promoted),
    })
    openedSubtaskId.value = "a"

    write.onContentChange("typed just now")
    await write.makeTask()
    await flushPromises()

    expect(bridge["subtasks:update"]).toHaveBeenCalledWith("a", {content: "typed just now"})
    const order = [bridge["subtasks:update"], bridge["subtasks:make-task"]].map((fn) => fn.mock.invocationCallOrder[0])
    expect(order[0]).toBeLessThan(order[1])
    expect(openedSubtaskId.value).toBeNull()
    expect(editor.editingTaskId).toBe("promoted-task")
  })

  it("keeps a pending subtask edit when the new task is saved at once", async () => {
    const {bridge, editor, wrapper} = await setup([])
    wrapper.unmount()
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: "fresh"})
    editor.addPendingSubtask("first")
    const id = editor.pendingSubtasks[0].id
    const {write} = mountSubtaskWrite(id)
    vi.spyOn(useTasksStore(), "createTask").mockResolvedValue(makeTask({id: "new-task"}))
    bridge["subtasks:create"].mockResolvedValue({subtasks: {upserted: [makeSubtask("s")]}})

    write.onContentChange("first, edited")
    await editor.commit()

    expect(bridge["subtasks:create"]).toHaveBeenCalledWith("new-task", "first, edited")
  })

  it("edits a failed pending subtask before retrying against the saved parent [task-editor#subtask-draft]", async () => {
    const {bridge, editor, wrapper} = await setup([], {
      "subtasks:create": vi
        .fn()
        .mockRejectedValueOnce(new Error("boom"))
        .mockResolvedValue({
          subtasks: {upserted: [makeSubtask("saved", {taskId: "new-task"})]},
        }),
    })
    wrapper.unmount()
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("First attempt")
    vi.spyOn(useTasksStore(), "createTask").mockResolvedValue(makeTask({id: "new-task"}))
    expect(await editor.commit()).toBe(false)

    const {write} = mountSubtaskWrite(editor.pendingSubtasks[0].id)
    write.onContentChange("Revised")
    await flushPromises()

    expect(editor.pendingSubtasks.map((item) => item.content)).toEqual(["Revised"])
    expect(await editor.commit()).toBe(true)
    expect(bridge["subtasks:create"].mock.calls).toEqual([
      ["new-task", "First attempt"],
      ["new-task", "Revised"],
    ])
  })

  it("writes to its own subtask when the panel moves to another task", async () => {
    const {bridge, editor, write} = await setup([makeSubtask("a")])

    write.onContentChange("typed late")
    await editor.open("task-2")
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()

    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
    expect(bridge["subtasks:update"]).toHaveBeenCalledWith("a", {content: "typed late"})
  })

  it("writes to the id directly when unmounted after the panel moved on", async () => {
    const {bridge, editor, write, wrapper} = await setup([makeSubtask("a")])

    write.onContentChange("typed late")
    await editor.open("task-2")
    wrapper.unmount()
    await flushPromises()

    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
    expect(bridge["subtasks:update"]).toHaveBeenCalledWith("a", {content: "typed late"})
  })

  it("does not recreate a subtask that delete removed while a write was queued", async () => {
    const releases: Array<() => void> = []
    let subtasksStore!: ReturnType<typeof useSubtasksStore>
    const {bridge, write, ...rest} = await setup([makeSubtask("a")], {
      "subtasks:update": vi.fn(() => new Promise((resolve) => releases.push(() => resolve({})))),
      "subtasks:delete": vi.fn(async () => {
        subtasksStore.applyBroadcast({subtasks: {removed: ["a"]}})
        return {subtasks: {removed: ["a"]}}
      }),
    })
    subtasksStore = rest.subtasksStore
    openedSubtaskId.value = "a"

    write.onContentChange("first")
    await vi.advanceTimersByTimeAsync(400)
    write.toggleDone()
    const removing = write.remove()
    await flushPromises()

    for (const release of releases.splice(0)) release()
    await flushPromises()
    for (const release of releases.splice(0)) release()
    await removing
    await flushPromises()

    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
    expect(openedSubtaskId.value).toBeNull()
  })

  it("makes a task after an earlier write failed", async () => {
    const {bridge, write} = await setup([makeSubtask("a")], {
      "subtasks:update": vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue({}),
    })
    vi.spyOn(console, "error").mockImplementation(() => {})

    write.onContentChange("typed")
    await write.makeTask()
    expect(bridge["subtasks:make-task"]).not.toHaveBeenCalled()

    await write.makeTask()
    expect(bridge["subtasks:make-task"]).toHaveBeenCalledWith("a")
  })

  it("keeps what is typed while the subtask is being recreated", async () => {
    let release!: () => void
    const {bridge, subtasksStore, write} = await setup([makeSubtask("a")], {
      "subtasks:create": vi.fn(
        () => new Promise((resolve) => (release = () => resolve({subtasks: {upserted: [makeSubtask("b", {content: "x1"})]}}))),
      ),
    })
    subtasksStore.applyBroadcast({subtasks: {removed: ["a"]}})
    await flushPromises()

    write.onContentChange("x1")
    await vi.advanceTimersByTimeAsync(400)
    write.onContentChange("x1x2")
    release()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()

    expect(write.content.value).toBe("x1x2")
    expect(openedSubtaskId.value).toBe("b")
    expect(bridge["subtasks:update"]).toHaveBeenCalledWith("b", {content: "x1x2"})
  })

  it("follows the row the create call returned rather than one another window added", async () => {
    const {bridge, subtasksStore, write} = await setup([makeSubtask("a")])
    bridge["subtasks:create"].mockImplementation(async () => {
      subtasksStore.applyBroadcast({subtasks: {upserted: [makeSubtask("c", {orderKey: "0"})]}})
      return {subtasks: {upserted: [makeSubtask("b", {orderKey: "z"})]}}
    })
    subtasksStore.applyBroadcast({subtasks: {removed: ["a"]}})
    await flushPromises()

    write.onContentChange("typed")
    await vi.advanceTimersByTimeAsync(400)
    await flushPromises()

    expect(openedSubtaskId.value).toBe("b")
  })
})
