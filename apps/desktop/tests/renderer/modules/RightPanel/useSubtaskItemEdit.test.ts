import {defineComponent, h, ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useSubtaskItemEdit} from "@/ui/modules/RightPanel/{fragments}/Subtasks/{fragments}/SubtaskItem/composables/useSubtaskItemEdit"
import {useSubtaskEditorOpen} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {enableAutoUnmount, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask as makeBaseSubtask, makeTask} from "../../../helpers/taskFixtures"

import type {Subtask} from "@daily/protocol"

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

describe("useSubtaskItemEdit", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
    useSubtaskEditorOpen().value = false
  })

  afterEach(() => {
    useSubtaskEditorOpen().value = false
  })

  function mountEdit(initial: Subtask) {
    const subtask = ref(initial)
    let edit!: ReturnType<typeof useSubtaskItemEdit>
    const wrapper = mount(
      defineComponent({
        setup() {
          edit = useSubtaskItemEdit(subtask)
          return () => h("div")
        },
      }),
    )
    return {edit, subtask, wrapper}
  }

  it("derives the title from the first line without markdown marks or body text", () => {
    const {edit} = mountEdit(makeSubtask("a"))

    expect(edit.title.value).toBe("subtask a")
  })

  it("edits only the first non-empty line and preserves leading blank lines and body", () => {
    const {edit} = mountEdit(makeSubtask("a", {content: "\n# subtask a\n\nbody of a"}))

    edit.startEditing()
    expect(edit.draft.value).toBe("# subtask a")

    edit.draft.value = "# renamed"
    expect(edit.commit()).toBe("\n# renamed\n\nbody of a")
    expect(edit.isEditing.value).toBe(false)
  })

  it("returns null on commit when the line is unchanged, emptied, or not editing", () => {
    const {edit} = mountEdit(makeSubtask("a"))

    expect(edit.commit()).toBeNull()

    edit.startEditing()
    edit.draft.value = "  # subtask a  "
    expect(edit.commit()).toBeNull()
    expect(edit.isEditing.value).toBe(false)

    edit.startEditing()
    edit.draft.value = "   "
    expect(edit.commit()).toBeNull()
    expect(edit.isEditing.value).toBe(false)
  })

  it("syncs isSubtaskEditorOpen while editing and clears it on cancel and unmount", () => {
    const isSubtaskEditorOpen = useSubtaskEditorOpen()
    const {edit, wrapper} = mountEdit(makeSubtask("a"))

    expect(isSubtaskEditorOpen.value).toBe(false)

    edit.startEditing()
    expect(edit.isEditing.value).toBe(true)
    expect(isSubtaskEditorOpen.value).toBe(true)

    edit.draft.value = "discarded"
    edit.cancel()
    expect(edit.isEditing.value).toBe(false)
    expect(isSubtaskEditorOpen.value).toBe(false)
    expect(edit.commit()).toBeNull()

    edit.startEditing()
    expect(isSubtaskEditorOpen.value).toBe(true)
    wrapper.unmount()
    expect(isSubtaskEditorOpen.value).toBe(false)
  })

  it("blocks editing and committing while a pending subtask is being deleted", async () => {
    const child = makeSubtask("child", {content: "Child"})
    const deleting = Promise.withResolvers<never>()
    mockBridgeIPC({
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:create": vi.fn().mockResolvedValue({subtasks: {upserted: [child]}}),
      "subtasks:update": vi.fn().mockRejectedValueOnce(new Error("Completion failed")),
      "subtasks:delete": vi
        .fn()
        .mockRejectedValueOnce(new Error("Delete failed"))
        .mockImplementationOnce(() => deleting.promise),
    })
    vi.spyOn(useTasksStore(), "createTask").mockResolvedValue(makeTask({id: child.taskId}))
    const editor = useTaskEditorStore()
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask(child.content)
    const pendingId = editor.pendingSubtasks[0].id
    editor.updatePendingSubtask(pendingId, {done: true})
    expect(await editor.commit()).toBe(false)
    expect(await editor.removePendingSubtask(pendingId)).toBe(false)

    const {edit} = mountEdit(editor.pendingSubtasks[0])
    edit.startEditing()
    edit.draft.value = "Renamed while deleting"

    const retry = editor.commit()
    await vi.waitFor(() => expect(edit.isDeleting.value).toBe(true))
    expect(edit.commit()).toBeNull()

    deleting.reject(new Error("Retry failed"))
    await retry
  })

  it("commits pending subtask inline edits on the parent save shortcut only", () => {
    const editor = useTaskEditorStore()
    editor.openNew({branchId: "main", milestoneId: null})
    editor.addPendingSubtask("first\n\nbody")
    const pending = editor.pendingSubtasks[0]

    const {edit} = mountEdit(pending)
    edit.startEditing()
    edit.draft.value = "updated"

    expect(edit.commitOnParentSave(new KeyboardEvent("keydown", {key: "a", code: "KeyA"}))).toBeNull()
    expect(edit.isEditing.value).toBe(true)

    expect(edit.commitOnParentSave(new KeyboardEvent("keydown", {key: "s", code: "KeyS", metaKey: true}))).toBe("updated\n\nbody")
    expect(edit.isEditing.value).toBe(false)

    const saved = mountEdit(makeSubtask("saved-1"))
    saved.edit.startEditing()
    saved.edit.draft.value = "changed"
    expect(saved.edit.commitOnParentSave(new KeyboardEvent("keydown", {key: "s", code: "KeyS", metaKey: true}))).toBeNull()
  })
})
