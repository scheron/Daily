import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useReferencedTaskNavigation} from "@/ui/modules/RightPanel/composables/useReferencedTaskNavigation"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {flushPromises} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

const PARENT_ID = "DT-parentTask12345678901"
const TARGET_ID = "DT-targetTask12345678901"
const DELETED_ID = "DT-deletedTsk12345678901"

function findUnsavedModal() {
  const modal = useBaseModal().stack.value.find((item) => item.id === "confirm-unsaved")
  return modal as {id: string; props: {onCancel: () => void; onDiscard: () => void; onSave: () => Promise<void>}} | undefined
}

describe("useReferencedTaskNavigation", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    nestedTarget.value = null
    useBaseModal().stack.value = []

    const parentTask = makeTask({id: PARENT_ID, content: `Parent referencing ${TARGET_ID}`})
    const targetTask = makeTask({id: TARGET_ID, content: "Target task", status: "in_progress"})
    const deletedTask = makeTask({id: DELETED_ID, content: "Deleted task", deletedAt: "2026-01-02T00:00:00.000Z"})

    mockBridgeIPC({
      "activity:get-by-task": vi.fn().mockResolvedValue([]),
      "comments:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
      "tasks:get-one": vi.fn(async (id: string) => {
        if (id === PARENT_ID) return parentTask
        if (id === TARGET_ID) return targetTask
        if (id === DELETED_ID) return deletedTask
        return null
      }),
    })

    useTasksStore().tasks = [parentTask, targetTask, deletedTask]
  })

  afterEach(() => {
    nestedTarget.value = null
    useTaskEditorStore().clear()
    useBaseModal().stack.value = []
  })

  it("opens a live referenced task directly when the current editor has no unsaved edits", async () => {
    const editorStore = useTaskEditorStore()
    await editorStore.open(PARENT_ID)
    const {openReferencedTask} = useReferencedTaskNavigation()

    await openReferencedTask(TARGET_ID)

    expect(editorStore.editingTaskId).toBe(TARGET_ID)
    expect(findUnsavedModal()).toBeUndefined()
  })

  it("guards dirty parent edits with ConfirmUnsavedModal before switching tasks", async () => {
    const editorStore = useTaskEditorStore()
    await editorStore.open(PARENT_ID)
    editorStore.patch({content: "Unsaved parent edit"})
    const {openReferencedTask} = useReferencedTaskNavigation()

    const firstAttempt = openReferencedTask(TARGET_ID)
    await flushPromises()
    const firstPrompt = findUnsavedModal()
    expect(firstPrompt).toBeDefined()
    expect(editorStore.editingTaskId).toBe(PARENT_ID)

    firstPrompt!.props.onCancel()
    await firstAttempt
    expect(editorStore.editingTaskId).toBe(PARENT_ID)
    expect(editorStore.draft?.content).toBe("Unsaved parent edit")

    const secondAttempt = openReferencedTask(TARGET_ID)
    await flushPromises()
    findUnsavedModal()!.props.onDiscard()
    await secondAttempt

    expect(editorStore.editingTaskId).toBe(TARGET_ID)
  })

  it("returns to the open parent task by clearing nestedTarget without prompting on self-reference", async () => {
    const editorStore = useTaskEditorStore()
    await editorStore.open(PARENT_ID)
    editorStore.patch({content: "Dirty parent content"})
    nestedTarget.value = {kind: "subtask", id: "s1"}

    const {openReferencedTask} = useReferencedTaskNavigation()
    await openReferencedTask(PARENT_ID)

    expect(findUnsavedModal()).toBeUndefined()
    expect(nestedTarget.value).toBeNull()
    expect(editorStore.editingTaskId).toBe(PARENT_ID)
    expect(editorStore.draft?.content).toBe("Dirty parent content")
  })

  it("ignores deleted and unknown task IDs without prompting or changing the open task", async () => {
    const editorStore = useTaskEditorStore()
    await editorStore.open(PARENT_ID)
    editorStore.patch({content: "Dirty parent content"})
    const {openReferencedTask} = useReferencedTaskNavigation()

    await openReferencedTask(DELETED_ID)
    await openReferencedTask("DT-unknownTask1234567890")

    expect(findUnsavedModal()).toBeUndefined()
    expect(editorStore.editingTaskId).toBe(PARENT_ID)
  })
})
