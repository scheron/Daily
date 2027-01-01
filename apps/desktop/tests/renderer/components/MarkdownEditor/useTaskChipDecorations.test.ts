// @vitest-environment happy-dom
import {nextTick, ref, shallowRef} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it} from "vitest"

import {useTasksStore} from "@/stores/tasks"
import {useTaskChipDecorations} from "@/ui/common/(editors)/MarkdownEditor/composables/useTaskChipDecorations"
import {createDailyMarkdownExtensions} from "@/ui/common/(editors)/MarkdownEditor/utils/createDailyMarkdownExtensions"
import {Editor} from "@tiptap/core"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"
import {typeTipTapText as typeText} from "../../../helpers/tiptapEditor"

const LIVE_ID = "DT-tgYAT0g33lAVOWNooneHz"
const SECOND_ID = "DT-1234567890abcdefghijk"
const DELETED_ID = "DT-deleted00000000000001"
const UNKNOWN_ID = "DT-unknown00000000000001"

function findChip(root: Element): HTMLElement | null {
  return root.querySelector("[data-task-chip]")
}

function findChips(root: Element): HTMLElement[] {
  return Array.from(root.querySelectorAll("[data-task-chip]"))
}

describe("useTaskChipDecorations", () => {
  let activeEditor: Editor | null = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    activeEditor?.destroy()
    activeEditor = null
    document.body.innerHTML = ""
  })

  function createEditor(content: string, initialEnabled = true) {
    const enabled = ref(initialEnabled)
    const editorRef = shallowRef<Editor | null>(null)
    const host = document.createElement("div")
    document.body.append(host)

    const {extension} = useTaskChipDecorations(editorRef, enabled)
    const editor = new Editor({
      content,
      contentType: "markdown",
      element: host,
      extensions: [...createDailyMarkdownExtensions(), extension],
    })
    editorRef.value = editor
    activeEditor = editor
    return {editor, enabled, host}
  }

  it("keeps standalone task IDs as plain text unless enabled and renders lossless chips when enabled", async () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "in_progress"})]
    const source = `Follow up on ${LIVE_ID} soon`

    const {editor, enabled, host} = createEditor(source, false)
    expect(findChip(host)).toBeNull()

    enabled.value = true
    await nextTick()

    const chip = findChip(host)
    expect(chip).not.toBeNull()
    expect(chip?.dataset.taskChip).toBe(LIVE_ID)
    expect(chip?.getAttribute("aria-label")).toBe("Open task ooneHz (In Progress)")
    expect(chip?.textContent).toBe("ooneHz")
    expect(editor.getMarkdown()).toBe(source)
    expect(editor.state.doc.textContent).toBe(source)

    editor.commands.setTextSelection(1)
    typeText(editor, "Note: ")
    expect(editor.getMarkdown()).toBe(`Note: ${source}`)

    expect(editor.commands.undo()).toBe(true)
    expect(editor.getMarkdown()).toBe(source)
  })

  it("skips inline code, fenced code blocks, links, embedded IDs, legacy IDs, unknown IDs, and deleted tasks", () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [
      makeTask({id: LIVE_ID, status: "todo"}),
      makeTask({id: DELETED_ID, status: "done", deletedAt: "2026-01-02T00:00:00.000Z"}),
      makeTask({id: "legacy-task-1", status: "todo"}),
    ]

    const markdown = [
      `${LIVE_ID} at start and **${LIVE_ID}** bold`,
      `Inline code \`${LIVE_ID}\` and link [${LIVE_ID}](https://example.com)`,
      `Embedded prefix-${LIVE_ID} ${LIVE_ID}suffix DT-short legacy-task-1 ${UNKNOWN_ID} ${DELETED_ID}`,
      "```",
      LIVE_ID,
      "```",
    ].join("\n\n")

    const {host} = createEditor(markdown)
    const chips = findChips(host)

    expect(chips).toHaveLength(2)
    expect(chips.map((chip) => chip.dataset.taskChip)).toEqual([LIVE_ID, LIVE_ID])
  })

  it("reveals raw task ID text when selection intersects the ID and restores the chip when selection moves away", () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "in_progress"}), makeTask({id: SECOND_ID, status: "done"})]
    const source = `Compare ${LIVE_ID} and ${SECOND_ID}.`

    const {editor, host} = createEditor(source)
    expect(findChips(host)).toHaveLength(2)

    const firstStart = 1 + "Compare ".length
    const firstEnd = firstStart + LIVE_ID.length

    editor.commands.setTextSelection(firstStart + 4)
    expect(findChips(host)).toHaveLength(1)
    expect(findChip(host)?.dataset.taskChip).toBe(SECOND_ID)

    editor.commands.setTextSelection(1)
    expect(findChips(host)).toHaveLength(2)

    editor.commands.setTextSelection({from: 1, to: firstEnd + 5})
    expect(findChips(host)).toHaveLength(1)

    editor.commands.setTextSelection(firstEnd)
    editor.view.dom.dispatchEvent(new FocusEvent("focus"))
    expect(findChips(host)).toHaveLength(1)

    editor.view.dom.dispatchEvent(new FocusEvent("blur"))
    expect(findChips(host)).toHaveLength(2)
  })

  it("updates chips reactively when task status changes or a task is deleted", async () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "in_progress"})]

    const {host} = createEditor(`See ${LIVE_ID}`)
    expect(findChip(host)?.getAttribute("aria-label")).toBe("Open task ooneHz (In Progress)")

    tasksStore.tasks[0].status = "done"
    await nextTick()
    expect(findChip(host)?.getAttribute("aria-label")).toBe("Open task ooneHz (Done)")

    tasksStore.tasks[0].deletedAt = "2026-01-03T00:00:00.000Z"
    await nextTick()
    expect(findChip(host)).toBeNull()
  })

  it("stops primary mousedown and keyboard activation events on chip widgets so ProseMirror does not mutate the document", () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "in_progress"})]
    const initial = `Inspect ${LIVE_ID} next`

    const {editor, host} = createEditor(initial)
    const chip = findChip(host)!

    const primaryDown = new MouseEvent("mousedown", {bubbles: true, cancelable: true, button: 0})
    chip.dispatchEvent(primaryDown)
    expect(primaryDown.defaultPrevented).toBe(true)
    expect(findChip(host)).not.toBeNull()

    chip.focus()
    const enterEvent = new KeyboardEvent("keydown", {key: "Enter", code: "Enter", bubbles: true, cancelable: true})
    chip.dispatchEvent(enterEvent)
    const spaceEvent = new KeyboardEvent("keydown", {key: " ", code: "Space", bubbles: true, cancelable: true})
    chip.dispatchEvent(spaceEvent)

    expect(enterEvent.defaultPrevented).toBe(false)
    expect(spaceEvent.defaultPrevented).toBe(false)
    expect(editor.state.doc.childCount).toBe(1)
    expect(editor.state.doc.textContent).toBe(initial)
  })
})
