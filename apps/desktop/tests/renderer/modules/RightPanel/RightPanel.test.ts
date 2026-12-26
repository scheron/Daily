// @vitest-environment happy-dom
// @ts-nocheck
import {defineComponent, h, ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask, makeTask} from "../../../helpers/taskFixtures"

const MarkdownEditorStub = defineComponent({
  props: {content: String, attachments: Boolean},
  emits: ["update:content"],
  setup(props, {emit, expose}) {
    const textarea = ref(null)
    expose({focus: () => textarea.value?.focus()})
    return () =>
      h("textarea", {
        ref: textarea,
        value: props.content,
        "aria-label": props.attachments ? "Markdown editor with attachments" : "Markdown editor",
        onInput: (event) => emit("update:content", event.target.value),
        onKeydown: (event) => {
          if (event.key === "Escape") event.preventDefault()
        },
      })
  },
})

describe("RightPanel subtask navigation", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id) => makeTask({id})),
      "comments:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:get-by-task": vi.fn().mockResolvedValue([makeSubtask({id: "s1", taskId: "task-1", content: "First subtask"})]),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("opens a subtask view from the list and returns to the task on Back", async () => {
    const {useTaskEditorStore} = await import("@/stores/task-editor")
    await useTaskEditorStore().open("task-1")
    const {default: RightPanel} = await import("@/ui/modules/RightPanel")

    wrapper = mount(RightPanel, {
      attachTo: document.body,
      props: {width: 420},
      global: {
        directives: {tooltip: {}},
        stubs: {Toolbar: true, Details: true, Editor: true, Footer: true, Comments: true, MarkdownEditor: MarkdownEditorStub},
      },
    })
    await flushPromises()

    expect(wrapper.get('button[aria-label="Add subtask"]').isVisible()).toBe(true)

    await wrapper.get('button[aria-label="Open subtask"]').trigger("click")
    await flushPromises()

    expect(wrapper.get('button[aria-label="Back"]').exists()).toBe(true)
    expect(wrapper.get('textarea[aria-label="Markdown editor with attachments"]').element.value).toBe("First subtask")
    expect(wrapper.get('button[aria-label="Add subtask"]').isVisible()).toBe(false)

    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()

    expect(wrapper.find('button[aria-label="Back"]').exists()).toBe(false)
    expect(wrapper.get('button[aria-label="Add subtask"]').isVisible()).toBe(true)
    expect(wrapper.text()).toContain("First subtask")
  })
})

describe("New subtask draft", () => {
  const markdown = "First line\n\n**Keep this**\n\n![Receipt](daily://file/receipt.png)"
  let wrapper
  let bridge
  let editor
  let tasks

  beforeEach(async () => {
    setActivePinia(createPinia())
    bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id) => makeTask({id})),
      "comments:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:create": vi.fn(async (taskId, content) => ({
        subtasks: {upserted: [{id: "saved-subtask", taskId, content, done: false, orderKey: "a"}]},
      })),
    })
    const {useTaskEditorStore} = await import("@/stores/task-editor")
    const {useTasksStore} = await import("@/stores/tasks")
    editor = useTaskEditorStore()
    tasks = useTasksStore()
  })

  afterEach(() => {
    editor.clear()
    wrapper?.unmount()
    wrapper = null
  })

  async function setup(newParent = false) {
    if (newParent) {
      editor.openNew({branchId: "main", milestoneId: null})
      editor.patch({content: "New parent"})
    } else await editor.open("task-1")

    const {default: RightPanel} = await import("@/ui/modules/RightPanel")
    wrapper = mount(RightPanel, {
      attachTo: document.body,
      props: {width: 420},
      global: {
        directives: {tooltip: {}},
        stubs: {Toolbar: true, Details: true, Editor: true, Footer: true, Comments: true, MarkdownEditor: MarkdownEditorStub},
      },
    })
    await flushPromises()
    await wrapper.get('button[aria-label="Add subtask"]').trigger("click")
    await flushPromises()
  }

  async function openDraft(keyboard = false) {
    const opener = wrapper.find('button[aria-label="Open subtask"]')
    expect(opener.exists(), "The new row offers Open subtask").toBe(true)
    if (keyboard) opener.element.focus()
    else await opener.trigger("mousedown")
    await opener.trigger("click")
    await flushPromises()
    return wrapper.get('textarea[aria-label="Markdown editor with attachments"]')
  }

  it("returns an empty draft to the focused row and removes it when focus leaves [task-editor#subtask-draft]", async () => {
    await setup()
    const richEditor = await openDraft(true)
    expect(document.activeElement).toBe(richEditor.element)
    expect(richEditor.element.value).toBe("")

    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('input[aria-label="New subtask"]').element)

    wrapper.get('button[aria-label="Hide completed"]').element.focus()
    await flushPromises()
    expect(wrapper.find('input[aria-label="New subtask"]').exists()).toBe(false)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
  })

  it("keeps the body and attachment through pointer opening, Escape and an inline rename [task-editor#subtask-draft]", async () => {
    await setup()
    await wrapper.get('input[aria-label="New subtask"]').setValue("First line")
    const richEditor = await openDraft()
    expect(richEditor.element.value).toBe("First line")
    await richEditor.setValue(markdown)
    await richEditor.trigger("keydown", {key: "Escape", code: "Escape"})
    await flushPromises()

    const row = wrapper.get('input[aria-label="New subtask"]')
    expect(document.activeElement).toBe(row.element)
    expect(row.element.value).toBe("First line")
    await row.setValue("Revised")
    const reopenedEditor = await openDraft(true)
    const revised = "Revised\n\n**Keep this**\n\n![Receipt](daily://file/receipt.png)"
    expect(reopenedEditor.element.value).toBe(revised)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()

    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()
    wrapper.get('button[aria-label="Hide completed"]').element.focus()
    await flushPromises()
    expect(bridge["subtasks:create"].mock.calls).toEqual([["task-1", revised]])
    expect(wrapper.find('input[aria-label="New subtask"]').exists()).toBe(false)
    expect(wrapper.text()).toContain("Revised")
  })

  it("keeps a checked item and its image when renaming after an editor visit [task-editor#subtask-draft]", async () => {
    await setup()
    await wrapper.get('input[aria-label="New subtask"]').setValue("- [x] Original ![Photo](photo.png)")
    const richEditor = await openDraft()
    expect(richEditor.element.value).toBe("- [x] Original ![Photo](photo.png)")

    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()
    const row = wrapper.get('input[aria-label="New subtask"]')
    const title = row.element.value
    await row.setValue("Revised")

    expect((await openDraft()).element.value).toBe("- [x] Revised ![Photo](photo.png)")
    expect(title).toBe("Original")
  })

  it("discards a draft with only empty bullets when focus leaves [task-editor#subtask-draft]", async () => {
    await setup(true)
    await (await openDraft()).setValue("- Original\n- ")
    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()
    await wrapper.get('input[aria-label="New subtask"]').setValue("")

    wrapper.get('button[aria-label="Hide completed"]').element.focus()
    await flushPromises()

    expect(editor.pendingSubtasks).toEqual([])
    expect(wrapper.find('input[aria-label="New subtask"]').exists()).toBe(false)
  })

  it("queues the full draft once and writes it against the newly saved parent [task-editor#subtask-draft]", async () => {
    await setup(true)
    const richEditor = await openDraft()
    await richEditor.setValue(markdown)
    await wrapper.get('button[aria-label="Back"]').trigger("click")
    await flushPromises()
    wrapper.get('button[aria-label="Hide completed"]').element.focus()
    await flushPromises()
    expect(editor.pendingSubtasks.map((item) => item.content)).toEqual([markdown])
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()

    tasks.createTask = vi.fn().mockResolvedValue({id: "new-parent"})
    await editor.commit()
    expect(bridge["subtasks:create"].mock.calls).toEqual([["new-parent", markdown]])
    expect(editor.pendingSubtasks).toEqual([])
  })

  it("returns to the saved parent when Cmd+S successfully retries the open pending subtask [task-editor#subtask-draft]", async () => {
    await setup(true)
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("Try again")
    tasks.createTask = vi.fn().mockResolvedValue({id: "task-1"})
    const {useSubtasksStore} = await import("@/stores/subtasks")
    const createSubtask = bridge["subtasks:create"].getMockImplementation()
    bridge["subtasks:create"].mockRejectedValueOnce(new Error("boom"))
    bridge["subtasks:create"].mockImplementation(async (id, content) => {
      const changes = await createSubtask(id, content)
      useSubtasksStore().applyBroadcast(changes)
      return changes
    })
    expect(await editor.commit()).toBe(false)
    await flushPromises()
    await wrapper.get('button[aria-label="Open subtask"]').trigger("click")
    await wrapper.get("textarea").setValue("Revised")

    window.dispatchEvent(new KeyboardEvent("keydown", {key: "s", code: "KeyS", metaKey: true}))
    await flushPromises()

    expect(wrapper.find('button[aria-label="Back"]').exists()).toBe(false)
    expect(editor.pendingSubtasks).toEqual([])
    expect(wrapper.text()).toContain("Revised")
  })

  it("saves the focused pending rename after a failed deletion on Cmd+S [task-editor#subtask-draft]", async () => {
    await setup(true)
    const child = makeSubtask({id: "saved-subtask", taskId: "task-1", content: "Original\n\nBody"})
    const revised = {...child, content: "Revised\n\nBody", done: true}
    editor.addPendingSubtask(child.content)
    const pendingId = editor.pendingSubtasks[0].id
    editor.updatePendingSubtask(pendingId, {done: true})
    tasks.createTask = vi.fn().mockResolvedValue({id: child.taskId})
    bridge["subtasks:create"].mockResolvedValue({subtasks: {upserted: [child]}})
    const update = vi
      .fn()
      .mockRejectedValueOnce(new Error("Completion failed"))
      .mockResolvedValue({subtasks: {upserted: [revised]}})
    const remove = vi
      .fn()
      .mockRejectedValueOnce(new Error("Delete failed"))
      .mockResolvedValue({subtasks: {removed: [child.id]}})
    bridge["subtasks:update"] = update
    bridge["subtasks:delete"] = remove
    expect(await editor.commit()).toBe(false)
    expect(await editor.removePendingSubtask(pendingId)).toBe(false)
    await flushPromises()

    const titleButton = wrapper.findAll("button").find((button) => button.text().trim() === "Original")
    expect(titleButton).toBeDefined()
    await titleButton.trigger("click")
    await flushPromises()
    const input = wrapper.get("input")
    await input.setValue("Revised")
    expect(document.activeElement).toBe(input.element)
    await input.trigger("keydown", {key: "s", code: "KeyS", metaKey: true})
    await flushPromises()

    expect(update.mock.calls.slice(1)).toEqual([[child.id, {content: revised.content, done: true}]])
    expect(remove.mock.calls).toEqual([[child.id]])
    expect(editor.pendingSubtasks).toEqual([])
  })

  it("discards on row Escape and resets when the active task changes [task-editor#subtask-draft]", async () => {
    await setup()
    await wrapper.get('input[aria-label="New subtask"]').setValue("Cancel this")
    await wrapper.get('input[aria-label="New subtask"]').trigger("keydown", {key: "Escape", code: "Escape"})
    await flushPromises()
    expect(wrapper.find('input[aria-label="New subtask"]').exists()).toBe(false)

    await wrapper.get('button[aria-label="Add subtask"]').trigger("click")
    await flushPromises()
    const richEditor = await openDraft()
    await richEditor.setValue(markdown)
    await editor.open("task-2")
    await flushPromises()
    expect(wrapper.find("textarea").exists()).toBe(false)
    expect(wrapper.find('input[aria-label="New subtask"]').exists()).toBe(false)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
  })
})
