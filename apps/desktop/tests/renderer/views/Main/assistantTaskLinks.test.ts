import {effectScope} from "vue"
import {createPinia, disposePinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {watchAssistantTaskLinks} from "@/ui/views/Main/composables/watchAssistantTaskLinks"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask, makeTask} from "../../../helpers/taskFixtures"

const target = makeTask({id: "DT-AbCdEfGhIjKlMnOpQr012", content: "Review"})
const original = makeTask({id: "DT-abCdEfGhIjKlMnOpQr012", content: "Review"})
describe("opening task links in Main [assistant#task-links]", () => {
  let scope: ReturnType<typeof effectScope>
  let pinia: ReturnType<typeof createPinia>

  beforeEach(() => {
    scope = effectScope()
    pinia = createPinia()
    setActivePinia(pinia)
  })

  afterEach(() => {
    const modal = useBaseModal()
    for (const {id} of [...modal.stack.value]) modal.remove(id)
    scope.stop()
    disposePinia(pinia)
  })

  async function setup() {
    const getTask = vi.fn((id: string) => Promise.resolve([target, original].find((task) => task.id === id) ?? null))
    const subscribe = vi.fn()
    const bridge = mockBridgeIPC({"tasks:get-one": getTask, "subtasks:create": vi.fn(), on: subscribe.mockReturnValue(vi.fn())})
    const modal = scope.run(() => useBaseModal())!
    function activePrompt() {
      return modal.stack.value.find((item) => !item.closing)
    }
    const editor = useTaskEditorStore()
    await editor.open(original.id)
    editor.patch({content: "Review with unsaved edits"})
    editor.subtaskDraft = {content: "Unsaved subtask", saving: false}

    scope.run(watchAssistantTaskLinks)
    const receive = subscribe.mock.calls.find(([channel]) => channel === "assistant:show-task")?.[1]
    return {getTask, bridge, modal, activePrompt, editor, openLink: (id: string) => receive?.(id)}
  }

  it("keeps the active draft on cancellation, then opens the exact scheduled task after discard", async () => {
    const {modal, activePrompt, editor, openLink} = await setup()

    const cancelled = openLink(target.id)
    await vi.waitFor(() => expect(activePrompt()).toBeDefined())
    const first = activePrompt()!
    ;(first.props.onCancel as () => void)()
    await cancelled
    expect(editor.editingTaskId).toBe(original.id)
    expect(editor.draft?.content).toBe("Review with unsaved edits")
    expect(editor.subtaskDraft?.content).toBe("Unsaved subtask")

    const accepted = openLink(target.id)
    await vi.waitFor(() => expect(activePrompt()).toBeDefined())
    modal.remove(first.id)
    const second = activePrompt()
    expect(second).toBeDefined()
    ;(second!.props.onDiscard as () => void)()
    await accepted
    expect(editor.editingTaskId).toBe(target.id)
    expect(editor.draft?.content).toBe("Review")
    expect(editor.draft?.scheduled).toEqual(target.scheduled)
  })

  it("preserves the current draft when the link targets the active task or a deleted task", async () => {
    const {bridge, getTask, activePrompt, editor, openLink} = await setup()
    const draft = editor.draft
    await openLink(original.id)
    getTask.mockResolvedValueOnce({...target, deletedAt: target.updatedAt})
    await openLink(target.id)

    expect(activePrompt()).toBeUndefined()
    expect(editor.editingTaskId).toBe(original.id)
    expect(editor.draft).toBe(draft)
    expect(editor.subtaskDraft?.content).toBe("Unsaved subtask")
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "error", message: "Task is no longer available"})
  })

  it("preserves pending edits when the destination disappears before discard is confirmed", async () => {
    const {bridge, getTask, activePrompt, editor, openLink} = await setup()

    const navigation = openLink(target.id)
    await vi.waitFor(() => expect(activePrompt()).toBeDefined())
    getTask.mockResolvedValue(null)
    const prompt = activePrompt()!
    ;(prompt.props.onDiscard as () => void)()
    await navigation

    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "error", message: "Task is no longer available"})
    expect(editor.editingTaskId).toBe(original.id)
    expect(editor.draft?.content).toBe("Review with unsaved edits")
    expect(editor.subtaskDraft?.content).toBe("Unsaved subtask")
  })

  it("prompts before leaving a clean editor changed during the second availability check", async () => {
    const {getTask, activePrompt, editor, openLink} = await setup()
    editor.discard()
    const lookup = Promise.withResolvers<typeof target>()
    getTask.mockResolvedValueOnce(target).mockReturnValueOnce(lookup.promise)

    const navigation = openLink(target.id)
    await vi.waitFor(() => expect(getTask).toHaveBeenCalledTimes(3))
    editor.patch({content: "New description"})
    editor.subtaskDraft = {content: "New subtask", saving: false}
    lookup.resolve(target)
    await vi.waitFor(() => expect(activePrompt()).toBeDefined())
    ;(activePrompt()!.props.onCancel as () => void)()
    await navigation

    expect(editor.editingTaskId).toBe(original.id)
    expect(editor.draft?.content).toBe("New description")
    expect(editor.subtaskDraft?.content).toBe("New subtask")
  })

  it("keeps a saved new parent open as an existing task when the destination disappears", async () => {
    const {bridge, getTask, activePrompt, editor, openLink} = await setup()
    const parent = makeTask({id: "saved-parent", content: "Parent"})
    const tasks = useTasksStore()
    tasks.createTask = vi.fn().mockResolvedValue(parent)
    tasks.updateTask = vi.fn().mockResolvedValue(true)
    bridge["subtasks:create"].mockResolvedValue({subtasks: {upserted: [makeSubtask({id: "saved-child", taskId: parent.id})]}})
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: parent.content})
    editor.addPendingSubtask("Child")
    getTask.mockResolvedValueOnce(target).mockResolvedValueOnce(null)

    const navigation = openLink(target.id)
    await vi.waitFor(() => expect(activePrompt()).toBeDefined())
    await (activePrompt()!.props.onSave as () => Promise<void>)()
    await navigation
    editor.patch({content: "Revised parent"})
    expect(await editor.commit()).toBe(true)

    expect(editor.editingTaskId).toBe(parent.id)
    expect(tasks.createTask).toHaveBeenCalledTimes(1)
    expect(tasks.updateTask).toHaveBeenCalledWith(parent.id, {content: "Revised parent"})
    expect(bridge["subtasks:create"]).toHaveBeenCalledExactlyOnceWith(parent.id, "Child")
  })
})
