// @ts-nocheck
import {nextTick} from "vue"
import {afterEach, describe, expect, it, vi} from "vitest"

import {mount} from "@vue/test-utils"

import type {VueWrapper} from "@vue/test-utils"

function makeTag(overrides = {}) {
  return {id: "tag-1", name: "tag", color: "#123456", branchId: "main", ...overrides}
}

const tags = ["alpha", "beta", "gamma", "delta"].map((name, index) =>
  makeTag({id: name, name, color: ["#123456", "#654321", "#0000ff", "#00ff00"][index]}),
)

describe("TagLine", () => {
  let wrapper: VueWrapper | undefined

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    vi.restoreAllMocks()
  })

  function visibleLabels(root: VueWrapper) {
    return root
      .findAll("span, button")
      .filter((element) => !element.element.closest('[aria-hidden="true"]'))
      .map((element) => element.text().trim())
  }

  async function mountWithWidths(tagList, containerWidth, props = {}) {
    const {default: TagLine} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/{fragments}/TagLine.vue")

    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.closest('[aria-hidden="true"]') ? 40 : containerWidth
    })

    wrapper = mount(TagLine, {props: {tags: tagList, ...props}, attachTo: document.body, global: {directives: {tooltip: {}}}})
    await nextTick()
    return wrapper
  }

  it("opens hidden tags in a noninteractive popover on hover without opening the card and closes when tags fit", async () => {
    const openCard = vi.fn()
    await mountWithWidths(tags, 120, {onClick: openCard})

    expect(visibleLabels(wrapper)).toEqual(["#alpha", "#beta", "+2"])
    expect(document.querySelector("[data-popup]")).toBeNull()

    const more = wrapper.get('button[aria-label="Show 2 more tags"]')
    await more.trigger("mouseenter")
    await nextTick()

    const popup = document.querySelector("[data-popup]")
    expect(popup).not.toBeNull()
    const hidden = [...popup.querySelectorAll("button")]
    expect(hidden.map((tag) => tag.textContent.replace(/\s/g, ""))).toEqual(["#gamma", "#delta"])
    expect(hidden.map((tag) => tag.disabled)).toEqual([true, true])
    expect(popup.querySelector("button:not(:disabled), a, [tabindex='0']")).toBeNull()

    await more.trigger("click")
    expect(openCard).not.toHaveBeenCalled()

    await wrapper.setProps({tags: tags.slice(0, 2)})
    await nextTick()
    expect(visibleLabels(wrapper)).toEqual(["#alpha", "#beta"])
    expect(wrapper.find('button[aria-label^="Show "]').exists()).toBe(false)
    expect(document.querySelector("[data-popup]")).toBeNull()
  })

  it("keeps the popover open on blur into its noninteractive content and closes when focus moves to another control", async () => {
    await mountWithWidths(tags, 120)
    const more = wrapper.get('button[aria-label^="Show "]')
    await more.trigger("focus")
    await more.trigger("blur", {relatedTarget: null})
    expect(document.querySelector("[data-popup]")).not.toBeNull()

    await more.trigger("blur", {relatedTarget: document.createElement("button")})
    expect(document.querySelector("[data-popup]")).toBeNull()
  })
})
