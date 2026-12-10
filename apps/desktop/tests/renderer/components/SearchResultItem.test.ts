// @vitest-environment happy-dom
import {defineComponent, h, nextTick, useTemplateRef} from "vue"
import {describe, expect, it} from "vitest"

import {watchFocusTrap} from "@/composables/watchFocusTrap"
import {mount} from "@vue/test-utils"
import {makeTask} from "../../helpers/taskFixtures"

import type {SearchMatch, TaskSearchResult} from "@daily/protocol"

function makeSearchResult(overrides: Partial<TaskSearchResult> = {}): TaskSearchResult {
  return {
    task: makeTask(),
    branch: null,
    matches: [],
    score: 0,
    ...overrides,
  }
}

describe("SearchResultItem", () => {
  it("highlights a phrase across Markdown formatting without changing the rendered text", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const wrapper = mount(SearchResultItem, {
      props: {query: "travel docs", result: makeSearchResult({task: makeTask({content: "**Travel** docs and ~~travel~~ docs"})})},
      global: {directives: {tooltip: {}}},
    })

    try {
      await nextTick()
      expect(wrapper.get("strong .markdown-search-highlight").text()).toBe("Travel")
      expect(wrapper.findAll(".markdown-search-highlight").map((mark) => mark.text())).toEqual(["Travel", "docs", "travel", "docs"])
      expect(wrapper.get(".markdown-preview-content").text()).toBe("Travel docs and travel docs")
    } finally {
      wrapper.unmount()
    }
  })

  it.each([
    {content: "**Travel** docs and travel docs", query: "travel docs", plainMatch: true, marks: ["Travel", " docs", "travel docs"]},
    {content: "~~Travel~~ docs", query: "travel docs", plainMatch: false, marks: ["Travel", " docs"]},
    {content: "İ • **İstanbul** hotel", query: "İstanbul hotel", plainMatch: false, marks: ["İstanbul", " hotel"]},
  ])("highlights every visible occurrence in $content", async ({content, query, plainMatch, marks}) => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const start = content.lastIndexOf(query)
    const matches: SearchMatch[] = plainMatch ? [{indices: [[start, start + query.length - 1]], value: query, key: "content"}] : []
    const wrapper = mount(SearchResultItem, {
      props: {query, result: makeSearchResult({task: makeTask({content}), matches})},
      global: {directives: {tooltip: {}}},
    })

    try {
      await nextTick()
      expect(wrapper.findAll(".markdown-search-highlight").map((mark) => mark.element.textContent)).toEqual(marks)
      expect(wrapper.find(".markdown-search-highlight .markdown-search-highlight").exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it("merges overlapping lowercase matches without duplicating formatted characters", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const wrapper = mount(SearchResultItem, {
      props: {query: "\u0307i", result: makeSearchResult({task: makeTask({content: "~~İ~~**İİ**."})})},
    })

    try {
      await nextTick()
      expect(wrapper.get(".markdown-preview-content").element.textContent).toBe("İİİ.")
      expect(wrapper.findAll(".markdown-search-highlight").map((mark) => mark.element.textContent)).toEqual(["İ", "İİ"])
    } finally {
      wrapper.unmount()
    }
  })

  it("highlights a contiguous phrase without matching across a fenced block", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const content = "travel\n\n```text\nunrelated\n```\n\ndocs\n\nLater **travel** docs."
    const wrapper = mount(SearchResultItem, {props: {query: "travel docs", result: makeSearchResult({task: makeTask({content})})}})

    try {
      await nextTick()
      expect(
        wrapper
          .findAll(".markdown-line")
          .filter((line) => line.find(".markdown-search-highlight").exists())
          .map((line) => line.text()),
      ).toEqual(["Later travel docs."])
      expect(wrapper.findAll(".markdown-search-highlight").map((mark) => mark.element.textContent)).toEqual(["travel", " docs"])
    } finally {
      wrapper.unmount()
    }
  })

  it("highlights a real phrase in a table cell and paragraph, not words split across cells", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const content = "| travel | docs |\n| --- | --- |\n| **Travel** docs | travel |\n\ndocs\n\nLater **travel** docs."
    const wrapper = mount(SearchResultItem, {
      props: {query: "travel docs", result: makeSearchResult({task: makeTask({content})})},
      global: {directives: {tooltip: {}}},
    })

    try {
      await nextTick()
      expect(wrapper.findAll("th .markdown-search-highlight").map((mark) => mark.text())).toEqual([])
      expect(wrapper.findAll("td .markdown-search-highlight").map((mark) => mark.text())).toEqual(["Travel", "docs"])
      expect(wrapper.findAll(".markdown-line .markdown-search-highlight").map((mark) => mark.text())).toEqual(["travel", "docs"])
    } finally {
      wrapper.unmount()
    }
  })

  it("wraps Tab from the last open-task button when its result has a tag", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const tag = {id: "work", name: "work", branchId: "main", color: "red", createdAt: "", updatedAt: "", deletedAt: null}
    const result = makeSearchResult({task: makeTask({tags: [tag]})})
    const wrapper = mount(
      defineComponent({
        setup() {
          watchFocusTrap(useTemplateRef("root"), true)
          return () => h("div", {ref: "root"}, [h("input"), h(SearchResultItem, {result})])
        },
      }),
      {attachTo: document.body, global: {directives: {tooltip: {}}}},
    )

    try {
      await nextTick()
      const open = wrapper.get<HTMLButtonElement>('button[aria-label="Open task"]')
      open.element.focus()
      await open.trigger("keydown", {key: "Tab"})
      expect(document.activeElement).toBe(wrapper.get("input").element)
    } finally {
      wrapper.unmount()
    }
  })

  it("leaves_TC-2_the_head_untouched_while_five_more_previews_mount", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")

    const first = mount(SearchResultItem, {
      attachTo: document.body,
      props: {result: makeSearchResult({task: makeTask({id: "task-0"})})},
    })
    await nextTick()

    const headMutations: MutationRecord[] = []
    const headObserver = new MutationObserver((records) => headMutations.push(...records))
    headObserver.observe(document.head, {childList: true, characterData: true, subtree: true})

    const rest = Array.from({length: 5}, (_, index) =>
      mount(SearchResultItem, {
        attachTo: document.body,
        props: {result: makeSearchResult({task: makeTask({id: `task-${index + 1}`})})},
      }),
    )
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve))
    headMutations.push(...headObserver.takeRecords())
    headObserver.disconnect()

    expect(headMutations).toHaveLength(0)

    first.unmount()
    rest.forEach((wrapper) => wrapper.unmount())
  })
  it("updates source matches on the same task while retaining the Markdown formatting", async () => {
    const {default: SearchResultItem} = await import("../../../src/renderer/src/ui/overlays/SearchModal/{fragments}/SearchResultItem.vue")
    const content = "Before **first** then `second`"
    const task = makeTask({content})
    const match = (text: string): SearchMatch => {
      const start = content.indexOf(text)
      return {indices: [[start, start + text.length - 1]], value: text, key: "content"}
    }
    const wrapper = mount(SearchResultItem, {
      attachTo: document.body,
      props: {result: makeSearchResult({task, matches: [match("first")]})},
    })

    await nextTick()
    expect(wrapper.find("strong .markdown-search-highlight").text()).toBe("first")

    await wrapper.setProps({result: makeSearchResult({task, matches: [match("second")]})})
    expect(wrapper.find("strong .markdown-search-highlight").exists()).toBe(false)
    expect(wrapper.find("code .markdown-search-highlight").text()).toBe("second")
    expect(wrapper.find("[contenteditable=true]").exists()).toBe(false)

    wrapper.unmount()
  })
})
