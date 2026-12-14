// @vitest-environment happy-dom
// @ts-nocheck
import {defineComponent, h, ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeSubtask} from "../../../helpers/taskFixtures"

function makeTask(id, overrides = {}) {
  return {
    id,
    branchId: "main",
    milestoneId: null,
    status: "in_progress",
    content: "task",
    minimized: false,
    orderIndex: 1024,
    scheduled: "2026-01-01",
    estimatedTime: 0,
    spentTime: 0,
    tags: [],
    attachments: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("RightPanel layout", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id) => makeTask(id)),
      "comments:get-by-task": vi.fn().mockResolvedValue([]),
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  async function setup(open) {
    const {useTaskEditorStore} = await import("../../../../src/renderer/src/stores/task-editor")
    const taskEditorStore = useTaskEditorStore()

    await open(taskEditorStore)

    const {default: RightPanel} = await import("../../../../src/renderer/src/ui/modules/RightPanel")

    wrapper = mount(RightPanel, {
      props: {width: 420},
      global: {
        directives: {tooltip: {}},
        stubs: {Toolbar: true, Details: true, Editor: true, Footer: true, Comments: true, History: true, Subtasks: true, SubtaskView: true},
      },
    })

    await wrapper.vm.$nextTick()
    return {taskEditorStore}
  }

  it("lays_a_saved_task_out_as_one_scroll_with_no_tabs_and_the_composer_in_the_footer", async () => {
    await setup((store) => store.open("task-1"))

    const scroller = wrapper.find(".overflow-y-auto")
    expect(wrapper.findAll("button")).toHaveLength(0)
    for (const section of ["details", "editor", "subtasks", "comments"]) expect(scroller.find(`${section}-stub`).exists()).toBe(true)
    expect(scroller.find("footer-stub").exists()).toBe(false)
    expect(wrapper.find("footer-stub").exists()).toBe(true)
    expect(wrapper.find("history-stub").exists()).toBe(false)
  })

  it("shows_subtasks_activity_and_the_composer_on_a_task_that_was_never_saved", async () => {
    await setup((store) => store.openNew({branchId: "main", milestoneId: null}))

    expect(wrapper.find("details-stub").exists()).toBe(true)
    expect(wrapper.find("editor-stub").exists()).toBe(true)
    expect(wrapper.find("subtasks-stub").exists()).toBe(true)
    expect(wrapper.find("comments-stub").exists()).toBe(true)
    expect(wrapper.find("footer-stub").exists()).toBe(true)
  })

  it("swaps_the_task_for_the_subtask_view_and_keeps_the_scroller_mounted", async () => {
    await setup((store) => store.open("task-1"))
    const {openedSubtaskId} = await import("../../../../src/renderer/src/ui/modules/RightPanel/composables/useSubtaskEditorOpen")

    openedSubtaskId.value = "s1"
    await wrapper.vm.$nextTick()

    expect(wrapper.find("subtask-view-stub").exists()).toBe(true)
    expect(wrapper.find(".overflow-y-auto").element.style.display).toBe("none")

    openedSubtaskId.value = null
    await wrapper.vm.$nextTick()

    expect(wrapper.find("subtask-view-stub").exists()).toBe(false)
    expect(wrapper.find(".overflow-y-auto").element.style.display).not.toBe("none")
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
      "tasks:get-one": vi.fn(async (id) => makeTask(id)),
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
    const MarkdownEditor = defineComponent({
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
    wrapper = mount(RightPanel, {
      attachTo: document.body,
      props: {width: 420},
      global: {
        directives: {tooltip: {}},
        stubs: {Toolbar: true, Details: true, Editor: true, Footer: true, Comments: true, MarkdownEditor},
      },
    })
    await flushPromises()
    await iconButton("plus").trigger("click")
    await flushPromises()
  }

  function iconButton(icon) {
    return wrapper.findAll("button").find((button) => button.find(`use[href="#${icon}"]`).exists())
  }

  async function openDraft(keyboard = false) {
    const opener = iconButton("chevron-right")
    expect(opener, "The new row offers Open subtask").toBeDefined()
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

    await iconButton("chevron-left").trigger("click")
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get("input").element)

    iconButton("eye-off").element.focus()
    await flushPromises()
    expect(wrapper.find("input").exists()).toBe(false)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
  })

  it("keeps the body and attachment through pointer opening, Escape and an inline rename [task-editor#subtask-draft]", async () => {
    await setup()
    await wrapper.get("input").setValue("First line")
    const richEditor = await openDraft()
    expect(richEditor.element.value).toBe("First line")
    await richEditor.setValue(markdown)
    await richEditor.trigger("keydown", {key: "Escape", code: "Escape"})
    await flushPromises()

    const row = wrapper.get("input")
    expect(document.activeElement).toBe(row.element)
    expect(row.element.value).toBe("First line")
    await row.setValue("Revised")
    const reopenedEditor = await openDraft(true)
    const revised = "Revised\n\n**Keep this**\n\n![Receipt](daily://file/receipt.png)"
    expect(reopenedEditor.element.value).toBe(revised)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()

    await iconButton("chevron-left").trigger("click")
    await flushPromises()
    iconButton("eye-off").element.focus()
    await flushPromises()
    expect(bridge["subtasks:create"].mock.calls).toEqual([["task-1", revised]])
    expect(wrapper.find("input").exists()).toBe(false)
    expect(wrapper.text()).toContain("Revised")
  })

  it("keeps a checked item and its image when renaming after an editor visit [task-editor#subtask-draft]", async () => {
    await setup()
    await wrapper.get("input").setValue("- [x] Original ![Photo](photo.png)")
    const richEditor = await openDraft()
    expect(richEditor.element.value).toBe("- [x] Original ![Photo](photo.png)")

    await iconButton("chevron-left").trigger("click")
    await flushPromises()
    const row = wrapper.get("input")
    const title = row.element.value
    await row.setValue("Revised")

    expect((await openDraft()).element.value).toBe("- [x] Revised ![Photo](photo.png)")
    expect(title).toBe("Original")
  })

  it("discards a draft with only empty bullets when focus leaves [task-editor#subtask-draft]", async () => {
    await setup(true)
    await (await openDraft()).setValue("- Original\n- ")
    await iconButton("chevron-left").trigger("click")
    await flushPromises()
    await wrapper.get("input").setValue("")

    iconButton("eye-off").element.focus()
    await flushPromises()

    expect(editor.pendingSubtasks).toEqual([])
    expect(wrapper.find("input").exists()).toBe(false)
  })

  it("queues the full draft once and writes it against the newly saved parent [task-editor#subtask-draft]", async () => {
    await setup(true)
    const richEditor = await openDraft()
    await richEditor.setValue(markdown)
    await iconButton("chevron-left").trigger("click")
    await flushPromises()
    iconButton("eye-off").element.focus()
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
    await iconButton("chevron-right").trigger("click")
    await wrapper.get("textarea").setValue("Revised")

    window.dispatchEvent(new KeyboardEvent("keydown", {key: "s", code: "KeyS", metaKey: true}))
    await flushPromises()

    expect(wrapper.find('[aria-label="Back"]').exists()).toBe(false)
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

    await wrapper.get("button.truncate").trigger("click")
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
    await wrapper.get("input").setValue("Cancel this")
    await wrapper.get("input").trigger("keydown", {key: "Escape", code: "Escape"})
    await flushPromises()
    expect(wrapper.find("input").exists()).toBe(false)

    await iconButton("plus").trigger("click")
    await flushPromises()
    const richEditor = await openDraft()
    await richEditor.setValue(markdown)
    await editor.open("task-2")
    await flushPromises()
    expect(wrapper.find("textarea").exists()).toBe(false)
    expect(wrapper.find("input").exists()).toBe(false)
    expect(bridge["subtasks:create"]).not.toHaveBeenCalled()
  })
})
