import {createPinia, setActivePinia} from "pinia"
import {beforeEach, expect, it, onTestFinished} from "vitest"

import {useTaskEditorStore} from "@/stores/task-editor"
import {createDailyMarkdownExtensions} from "@/ui/common/(editors)/MarkdownEditor/utils/createDailyMarkdownExtensions"
import {useSubtaskDraftTitle} from "@/ui/modules/RightPanel/{fragments}/Subtasks/{fragments}/SubtaskDraftItem/composables/useSubtaskDraftTitle"
import {Editor} from "@tiptap/core"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

beforeEach(() => {
  mockBridgeIPC()
  setActivePinia(createPinia())
})

function renameDraft(content: string, title: string) {
  const store = useTaskEditorStore()
  store.subtaskDraft = {content, saving: false}
  const draftTitle = useSubtaskDraftTitle()
  const previousTitle = draftTitle.value
  draftTitle.value = title
  return {previousTitle, content: store.subtaskDraft.content}
}

it("keeps a single quote marker when typing a title in the new row [task-editor#subtask-draft]", () => {
  const store = useTaskEditorStore()
  store.subtaskDraft = {content: "", saving: false}
  const draftTitle = useSubtaskDraftTitle()

  draftTitle.value = ">"
  const firstKeystroke = draftTitle.value
  draftTitle.value = ">a"

  expect(store.subtaskDraft.content).toBe(">a")
  expect(firstKeystroke).toBe(">")
  expect(draftTitle.value).toBe(">a")
})

it.each([">", "-", "- [ ]"])("discards a draft after clearing the only text after %j [task-editor#subtask-draft]", async (marker) => {
  const store = useTaskEditorStore()
  store.openNew({branchId: "main", milestoneId: null})
  const {previousTitle} = renameDraft(`${marker} Original`, "")

  await store.saveSubtaskDraft()

  expect(previousTitle).toBe("Original")
  expect(store.pendingSubtasks).toEqual([])
  expect(store.subtaskDraft).toBeNull()
})

it("keeps a formatted draft's remaining Markdown when the row title is cleared [task-editor#subtask-draft]", () => {
  expect(renameDraft("> Original\n> ![Photo](photo.png)", "")).toEqual({
    previousTitle: "Original",
    content: "> \n> ![Photo](photo.png)",
  })
})

it("keeps a leading image attachment when the user adds a title inline [task-editor#subtask-draft]", () => {
  const attachment = "![Receipt](daily://file/receipt.png)"

  expect(renameDraft(attachment, "Receipt")).toEqual({previousTitle: "", content: `Receipt\n\n${attachment}`})
})

it.each(["Photo (1)", "Photo on\ntwo lines"])("keeps images with title %j when the row title changes [task-editor#subtask-draft]", (imageTitle) => {
  const attachments = `![Receipt](daily://file/receipt.png) ![Photo](<https://example.com/photo(1).png> "${imageTitle}")`

  expect(renameDraft(`First ${attachments}\n\n**Keep this**`, "Revised")).toEqual({
    previousTitle: "First",
    content: `Revised ${attachments}\n\n**Keep this**`,
  })
})

it("keeps Markdown after a multiline image title when renaming [task-editor#subtask-draft]", () => {
  const body = '![Photo](photo.png "one\ntwo") **Keep this**\n\nLater'

  expect(renameDraft(`First ${body}`, "Revised")).toEqual({previousTitle: "First", content: `Revised ${body}`})
})

it("keeps a multiline image and its following text inside a blockquote when renaming [task-editor#subtask-draft]", () => {
  const body = '![Photo](photo.png "one\n> two") **Keep this**\n\nLater'
  const {content, previousTitle} = renameDraft(`> First ${body}`, "Revised")
  const editor = new Editor({
    content,
    contentType: "markdown",
    element: document.createElement("div"),
    extensions: createDailyMarkdownExtensions(),
  })
  onTestFinished(() => editor.destroy())

  expect(editor.view.dom.querySelector("blockquote img")?.getAttribute("src")).toBe("photo.png")
  expect(editor.view.dom.querySelector("blockquote strong")?.textContent).toBe("Keep this")
  expect(content).toBe(`> Revised ${body}`)
  expect(previousTitle).toBe("First")
})

it("keeps both image paragraphs in a quoted ordered-list item when renaming [task-editor#subtask-draft]", () => {
  const body = '![First](first.png "one\n>     two")\n>\n>     ![Second](second.png)'
  const {content, previousTitle} = renameDraft(`> 10. Original ${body}`, "Revised")
  const editor = new Editor({
    content,
    contentType: "markdown",
    element: document.createElement("div"),
    extensions: createDailyMarkdownExtensions(),
  })
  onTestFinished(() => editor.destroy())

  const images = editor.view.dom.querySelectorAll("blockquote ol[start='10'] li img[src]")
  expect(Array.from(images, (image) => image.getAttribute("src"))).toEqual(["first.png", "second.png"])
  expect(previousTitle).toBe("Original")
  expect(content).toBe(`> 10. Revised ${body}`)
})

it("keeps a later image in a quoted ordered-list item when the title has no image [task-editor#subtask-draft]", () => {
  const body = ">\n>     ![Second](second.png)"
  const {content, previousTitle} = renameDraft(`> 10. Original\n${body}`, "Revised")
  const editor = new Editor({
    content,
    contentType: "markdown",
    element: document.createElement("div"),
    extensions: createDailyMarkdownExtensions(),
  })
  onTestFinished(() => editor.destroy())

  expect(editor.view.dom.querySelector("blockquote ol[start='10'] li img[src]")?.getAttribute("src")).toBe("second.png")
  expect(previousTitle).toBe("Original")
  expect(content).toBe(`> 10. Revised\n${body}`)
})

it.each([
  {marker: "[x]", checked: true},
  {marker: "[ ]", checked: false},
])("keeps checklist marker $marker and its inline image when renaming [task-editor#subtask-draft]", ({marker, checked}) => {
  const attachment = "![Photo](photo.png)"
  const {content, previousTitle} = renameDraft(`- ${marker} Original ${attachment}`, "Revised")
  const editor = new Editor({
    content,
    contentType: "markdown",
    element: document.createElement("div"),
    extensions: createDailyMarkdownExtensions(),
  })
  onTestFinished(() => editor.destroy())

  const item = editor.view.dom.querySelector('ul[data-type="taskList"] li[data-type="taskItem"]')
  expect(item?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(checked)
  expect(item?.querySelector("img[src]")?.getAttribute("src")).toBe("photo.png")
  expect(previousTitle).toBe("Original")
  expect(content).toBe(`- ${marker} Revised ${attachment}`)
})
