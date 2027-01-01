// @vitest-environment happy-dom
// @ts-nocheck
import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {installFakeResizeObserver} from "../../helpers/resizeObserver"
import {makeTask} from "../../helpers/taskFixtures"

installFakeResizeObserver()

function makeComment(overrides = {}) {
  return {
    id: "comment-1",
    taskId: "task-1",
    branchId: "main",
    content: "comment",
    kind: "manual",
    provider: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

function makeSearchResult(overrides = {}) {
  return {
    task: makeTask(),
    branch: null,
    matches: [],
    score: 0,
    ...overrides,
  }
}

async function settle() {
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await nextTick()
}

describe("MarkdownContent", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("highlights a fenced language in a static preview", async () => {
    const {default: MarkdownContent} = await import("../../../src/renderer/src/ui/common/(misc)/MarkdownContent.vue")

    wrapper = mount(MarkdownContent, {props: {content: "```ruby\ndef greet\n  1\nend\n```"}, attachTo: document.body})
    await settle()

    expect(wrapper.element.textContent).toContain("def greet")

    await vi.waitFor(
      () => {
        expect(Array.from(wrapper.element.querySelectorAll("span")).some((token) => token.textContent === "def")).toBe(true)
      },
      {timeout: 2000},
    )
  })

  it("counts a rendered image with parentheses in its destination on a deleted task", async () => {
    const {default: DeletedTaskItem} =
      await import("../../../src/renderer/src/ui/views/Settings/{fragments}/DeletedTasks/{fragments}/DeletedTaskItem.vue")
    const content = "![Photo](https://example.com/photo(1).png)\n\n`![Example](example.png)`"
    wrapper = mount(DeletedTaskItem, {
      props: {task: makeTask({content})},
      attachTo: document.body,
      global: {directives: {tooltip: {}}},
    })
    await settle()

    expect(wrapper.findAll("img")).toHaveLength(1)
    expect(wrapper.get("img").attributes("src")).toBe("https://example.com/photo(1).png")
    expect(wrapper.findAll("span").some((span) => span.text().trim() === "1")).toBe(true)

    await wrapper.setProps({task: makeTask({content: "`![Example](example.png)`"})})
    await settle()

    expect(wrapper.findAll("img")).toHaveLength(0)
    expect(wrapper.findAll("span").some((span) => span.text().trim() === "1")).toBe(false)
  })

  it("mounts_TC-5_a_board_card_a_comment_a_deleted_task_and_a_search_result_with_no_editor_behind_any_of_them", async () => {
    const {default: TaskCard} = await import("../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {default: CommentItem} = await import("../../../src/renderer/src/ui/modules/RightPanel/{fragments}/Comments/{fragments}/CommentItem")
    const {default: DeletedTaskItem} =
      await import("../../../src/renderer/src/ui/views/Settings/{fragments}/DeletedTasks/{fragments}/DeletedTaskItem.vue")
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")

    const twoLines = "First line of the description\nSecond line of the description"
    const updatedLines = "Changed first line\nChanged second line"

    const globalStubs = {directives: {tooltip: {}}}

    const card = mount(TaskCard, {props: {task: makeTask({content: twoLines})}, global: globalStubs, attachTo: document.body})
    const comment = mount(CommentItem, {props: {comment: makeComment({content: twoLines})}, global: globalStubs, attachTo: document.body})
    const deleted = mount(DeletedTaskItem, {props: {task: makeTask({content: twoLines})}, global: globalStubs, attachTo: document.body})
    const searchResult = mount(SearchResultItem, {
      props: {result: makeSearchResult({task: makeTask({content: twoLines})})},
      global: globalStubs,
      attachTo: document.body,
    })

    await settle()

    for (const each of [card, comment, deleted, searchResult]) {
      expect(each.text()).toContain("First line of the description")
      expect(each.element.querySelector("[contenteditable=true]")).toBeNull()
    }

    await card.setProps({task: makeTask({content: updatedLines})})
    await comment.setProps({comment: makeComment({content: updatedLines})})
    await deleted.setProps({task: makeTask({content: updatedLines})})
    await searchResult.setProps({
      result: makeSearchResult({
        task: makeTask({content: updatedLines}),
        matches: [{indices: [[0, 6]], value: "Changed", key: "plainText"}],
      }),
    })
    await settle()

    for (const each of [card, comment, deleted, searchResult]) {
      expect(each.text()).toContain("Changed first line")
      expect(each.element.querySelector("[contenteditable=true]")).toBeNull()
    }

    card.unmount()
    comment.unmount()
    deleted.unmount()
    searchResult.unmount()
  })

  it("opens_TC-6_the_image_preview_with_the_clicked_images_url", async () => {
    const {default: MarkdownContent} = await import("../../../src/renderer/src/ui/common/(misc)/MarkdownContent.vue")
    const {useBaseModal} = await import("../../../src/renderer/src/composables/useBaseModal")

    wrapper = mount(MarkdownContent, {props: {content: "![a](daily://file/abc)"}, attachTo: document.body})
    await settle()

    const image = wrapper.element.querySelector('img[alt="a"]')
    expect(image).not.toBeNull()

    image.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true}))
    await nextTick()

    const modal = useBaseModal("image-preview")
    expect(modal.isOpen.value).toBe(true)
    expect(modal.stack.value.find((item) => item.id === "image-preview")?.props.src).toBe("daily://file/abc")

    modal.remove("image-preview")
  })

  it("opens_TC-7_the_link_externally_without_navigating", async () => {
    const bridge = mockBridgeIPC({"shell:open-external": vi.fn().mockResolvedValue(true)})
    const {default: MarkdownContent} = await import("../../../src/renderer/src/ui/common/(misc)/MarkdownContent.vue")

    wrapper = mount(MarkdownContent, {props: {content: "[docs](https://example.com)"}, attachTo: document.body})
    await settle()

    const link = wrapper.element.querySelector("a[href]")
    expect(link).not.toBeNull()

    const event = new MouseEvent("click", {bubbles: true, cancelable: true})
    link.dispatchEvent(event)

    expect(bridge["shell:open-external"]).toHaveBeenCalledWith("https://example.com")
    expect(event.defaultPrevented).toBe(true)
  })

  it("keeps standalone task IDs as plain text unless taskChips is enabled", async () => {
    const {default: MarkdownContent} = await import("../../../src/renderer/src/ui/common/(misc)/MarkdownContent.vue")
    const {useTasksStore} = await import("../../../src/renderer/src/stores/tasks")
    const liveId = "DT-tgYAT0g33lAVOWNooneHz"
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: liveId, status: "in_progress"})]

    wrapper = mount(MarkdownContent, {props: {content: `Check ${liveId}`}, attachTo: document.body})
    await settle()

    expect(wrapper.element.querySelector("[data-task-chip]")).toBeNull()
    expect(wrapper.element.textContent).toContain(liveId)
  })

  it("emits open-task when a rendered task chip is clicked", async () => {
    const {default: MarkdownContent} = await import("../../../src/renderer/src/ui/common/(misc)/MarkdownContent.vue")
    const {useTasksStore} = await import("../../../src/renderer/src/stores/tasks")
    const liveId = "DT-tgYAT0g33lAVOWNooneHz"
    useTasksStore().tasks = [makeTask({id: liveId, status: "in_progress"})]

    wrapper = mount(MarkdownContent, {props: {content: `Check ${liveId}`, taskChips: true}, attachTo: document.body})
    await settle()

    const chip = wrapper.element.querySelector("[data-task-chip]")
    expect(chip).not.toBeNull()
    expect(chip.textContent).toBe("ooneHz")

    chip.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true}))
    await nextTick()
    expect(wrapper.emitted("open-task")).toEqual([[liveId]])
  })
})
