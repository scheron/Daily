import {defineComponent, h, nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useTaskEditor} from "@/ui/modules/RightPanel/composables/useTaskEditor"
import {enableAutoUnmount, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

enableAutoUnmount(afterEach)

describe("useTaskEditor", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useBaseModal().stack.value.splice(0)
  })

  afterEach(() => {
    useBaseModal().stack.value.splice(0)
    vi.restoreAllMocks()
  })

  async function setup(tasks = [makeTask({id: "t1", orderIndex: 100}), makeTask({id: "t2", orderIndex: 200})]) {
    const bridge = mockBridgeIPC({
      "tasks:create": vi.fn().mockResolvedValue({}),
      "tasks:update": vi.fn().mockResolvedValue({}),
    })
    const tasksStore = useTasksStore()
    tasksStore.activeDay = "2030-01-02"
    tasksStore.tasks = tasks
    const taskEditorStore = useTaskEditorStore()

    let editor!: ReturnType<typeof useTaskEditor>
    mount(
      defineComponent({
        setup() {
          editor = useTaskEditor()
          return () => h("div")
        },
      }),
    )
    await flushPromises()
    return {editor, taskEditorStore, tasksStore, bridge}
  }

  it("reports isEditing false for a new unsaved draft and true when editing an existing task", async () => {
    const {editor, taskEditorStore} = await setup()

    expect(editor.isOpen.value).toBe(false)
    expect(editor.isEditing.value).toBe(false)

    taskEditorStore.openNew({branchId: "main", milestoneId: null})
    expect(editor.isOpen.value).toBe(true)
    expect(editor.isNew.value).toBe(true)
    expect(editor.isEditing.value).toBe(false)
    expect(editor.editingTaskId.value).toBeNull()
    expect(editor.flatOrderedTasks.value).toEqual([])
    expect(editor.canPrev.value).toBe(false)
    expect(editor.canNext.value).toBe(false)

    await taskEditorStore.open("t1")
    expect(editor.isOpen.value).toBe(true)
    expect(editor.isNew.value).toBe(false)
    expect(editor.isEditing.value).toBe(true)
    expect(editor.editingTaskId.value).toBe("t1")
  })

  it("enables canSave only when the open draft is dirty and has non-blank content", async () => {
    const {editor, taskEditorStore} = await setup()

    taskEditorStore.openNew({branchId: "main", milestoneId: null})
    expect(editor.canSave.value).toBe(false)

    taskEditorStore.addPendingSubtask("sub")
    taskEditorStore.patch({content: "   "})
    expect(taskEditorStore.isDirty).toBe(true)
    expect(editor.canSave.value).toBe(false)

    editor.onBodyChange("Ship it")
    expect(editor.canSave.value).toBe(true)
  })

  it("closes after committing a new task via commitDraft but stays open when updating an existing task", async () => {
    const {editor, taskEditorStore, bridge} = await setup()

    taskEditorStore.openNew({branchId: "main", milestoneId: null})
    editor.onBodyChange("Fresh task")
    await editor.commitDraft()

    expect(bridge["tasks:create"]).toHaveBeenCalledTimes(1)
    expect(editor.isOpen.value).toBe(false)

    await taskEditorStore.open("t1")
    editor.onBodyChange("Updated task")
    await editor.commitDraft()

    expect(bridge["tasks:update"]).toHaveBeenCalledWith("t1", {content: "Updated task"})
    expect(editor.isOpen.value).toBe(true)
    expect(editor.editingTaskId.value).toBe("t1")
  })

  it("navigates across ordered board tasks and gates leaving a dirty draft on unsaved confirmation", async () => {
    const {editor, taskEditorStore} = await setup()
    const {stack} = useBaseModal()

    await taskEditorStore.open("t1")
    await nextTick()
    expect(editor.currentIndex.value).toBe(0)
    expect(editor.canPrev.value).toBe(false)
    expect(editor.canNext.value).toBe(true)

    await editor.navigateNext()
    await flushPromises()
    expect(editor.editingTaskId.value).toBe("t2")
    expect(editor.canPrev.value).toBe(true)
    expect(editor.canNext.value).toBe(false)

    editor.onBodyChange("Dirty edit")
    const cancelNav = editor.navigatePrev()
    const cancelModal = stack.value.at(-1)
    ;(cancelModal?.props.onCancel as () => void)()
    await cancelNav
    expect(editor.editingTaskId.value).toBe("t2")

    const discardNav = editor.navigatePrev()
    const discardModal = stack.value.at(-1)
    ;(discardModal?.props.onDiscard as () => void)()
    await discardNav
    await flushPromises()
    expect(editor.editingTaskId.value).toBe("t1")

    await editor.close()
    expect(editor.isOpen.value).toBe(false)
  })
})
