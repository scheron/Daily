import {defineComponent, h} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {toasts} from "@/composables/useToasts"
import {useSubtasksStore} from "@/stores/subtasks"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useSubtasksList} from "@/ui/modules/RightPanel/{fragments}/Subtasks/composables/useSubtasksList"
import {openedSubtaskId, openSubtask} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {enableAutoUnmount, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask as makeBaseSubtask, makeTask} from "../../../helpers/taskFixtures"

import type {Subtask} from "@daily/protocol"

vi.mock("@/composables/useToasts", () => ({toasts: {error: vi.fn(), success: vi.fn()}}))

enableAutoUnmount(afterEach)

function makeSubtask(id: string, overrides: Partial<Subtask> = {}): Subtask {
  return makeBaseSubtask({
    id,
    taskId: "task-1",
    content: `# subtask ${id}\n\nbody of ${id}`,
    orderKey: id,
    ...overrides,
  })
}

describe("useSubtasksList", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(toasts.error).mockClear()
    openedSubtaskId.value = null
  })

  afterEach(() => {
    openedSubtaskId.value = null
  })

  async function setup(list: Subtask[], overrides: Record<string, unknown> = {}) {
    const bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id: string) => makeTask({id})),
      "subtasks:get-by-task": vi.fn().mockResolvedValue(list),
      "subtasks:create": vi.fn().mockResolvedValue({}),
      "subtasks:update": vi.fn().mockResolvedValue({}),
      "subtasks:delete": vi.fn().mockResolvedValue({}),
      "subtasks:make-task": vi.fn().mockResolvedValue(null),
      ...overrides,
    })

    const editor = useTaskEditorStore()
    await editor.open("task-1")

    let vm!: ReturnType<typeof useSubtasksList>
    mount(
      defineComponent({
        setup() {
          vm = useSubtasksList()
          return () => h("div")
        },
      }),
    )
    await flushPromises()
    return {vm, bridge, editor, subtasksStore: useSubtasksStore()}
  }

  it("exposes done and total counts and returns null when empty", async () => {
    const {vm, subtasksStore} = await setup([makeSubtask("a"), makeSubtask("b", {done: true})])
    subtasksStore.subtaskCounts = {"task-1": {done: 1, total: 2}}
    expect(vm.count.value).toEqual({done: 1, total: 2})

    subtasksStore.subtaskCounts = {}
    expect(vm.count.value).toBeNull()
  })

  it("hides completed subtasks when isHidingCompleted is enabled", async () => {
    const {vm} = await setup([makeSubtask("a"), makeSubtask("b", {done: true})])

    expect(vm.visibleSubtasks.value.map((item) => item.id)).toEqual(["a", "b"])

    vm.isHidingCompleted.value = true

    expect(vm.visibleSubtasks.value.map((item) => item.id)).toEqual(["a"])
  })

  it("marks a subtask done and deletes a subtask through the bridge", async () => {
    const {vm, bridge} = await setup([makeSubtask("a")], {
      "subtasks:delete": vi.fn(async (id: string) => ({subtasks: {removed: [id]}})),
    })

    await vm.setSubtaskDone("a", true)
    expect(bridge["subtasks:update"]).toHaveBeenCalledWith("a", {done: true})

    await vm.removeSubtask("a")
    expect(bridge["subtasks:delete"]).toHaveBeenCalledWith("a")
    expect(vm.visibleSubtasks.value).toEqual([])
  })

  it("opens the subtask view for a subtask id", () => {
    openSubtask("a")
    expect(openedSubtaskId.value).toBe("a")
  })

  it("keeps the draft open after saving with keepAdding and closes it on regular save", async () => {
    let created = 0
    const {vm, bridge, editor} = await setup([makeSubtask("a")], {
      "subtasks:create": vi.fn(async (taskId: string, content: string) => ({
        subtasks: {upserted: [makeSubtask(`z${++created}`, {taskId, content})]},
      })),
    })

    vm.startDraft()
    expect(vm.subtaskDraft.value).toEqual({content: "", saving: false})
    vm.subtaskDraft.value!.content = "  Обновить changelog  "
    await editor.saveSubtaskDraft(true)

    expect(bridge["subtasks:create"]).toHaveBeenCalledWith("task-1", "Обновить changelog")
    expect(vm.visibleSubtasks.value.map((item) => item.content)).toEqual(["# subtask a\n\nbody of a", "Обновить changelog"])
    expect(vm.subtaskDraft.value).toEqual({content: "", saving: false})

    vm.subtaskDraft.value!.content = "Проверить сборку"
    await editor.saveSubtaskDraft()

    expect(vm.subtaskDraft.value).toBeNull()
    expect(vm.visibleSubtasks.value.map((item) => item.content)).toEqual(["# subtask a\n\nbody of a", "Обновить changelog", "Проверить сборку"])
  })

  it("closes an empty draft without creating a subtask", async () => {
    const {vm, bridge, editor} = await setup([makeSubtask("a")])

    vm.startDraft()
    await editor.saveSubtaskDraft()

    expect(vm.subtaskDraft.value).toBeNull()
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
  })

  it("reports a failed subtask add with a toast and preserves the draft content", async () => {
    const {vm, editor} = await setup([], {"subtasks:create": vi.fn().mockRejectedValue(new Error("boom"))})
    vi.spyOn(console, "error").mockImplementation(() => {})

    vm.startDraft()
    vm.subtaskDraft.value!.content = "x"
    await editor.saveSubtaskDraft(true)

    expect(toasts.error).toHaveBeenCalledWith("Failed to add the subtask")
    expect(vm.subtaskDraft.value?.content).toBe("x")
  })

  it("writes the new subtask once when a regular save runs during an in-flight keepAdding save [task-editor#subtask-draft]", async () => {
    const {promise, resolve} = Promise.withResolvers<{subtasks: {upserted: Subtask[]}}>()
    const {vm, bridge, editor} = await setup([], {"subtasks:create": vi.fn(() => promise)})

    vm.startDraft()
    vm.subtaskDraft.value!.content = "One subtask"
    const enterSave = editor.saveSubtaskDraft(true)
    const blurSave = editor.saveSubtaskDraft()
    resolve({subtasks: {upserted: [makeSubtask("saved", {content: "One subtask"})]}})
    await Promise.all([enterSave, blurSave])
    await flushPromises()

    expect(bridge["subtasks:create"].mock.calls).toEqual([["task-1", "One subtask"]])
    expect(vm.visibleSubtasks.value.map((item) => item.content)).toEqual(["One subtask"])
    expect(vm.subtaskDraft.value).toBeNull()
  })
})
