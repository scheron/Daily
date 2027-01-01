// @vitest-environment happy-dom
import {defineComponent, h, nextTick, useTemplateRef} from "vue"
import {afterEach, describe, expect, it, vi} from "vitest"

import {watchTaskChipPreview} from "@/composables/watchTaskChipPreview"
import {enableAutoUnmount, mount} from "@vue/test-utils"

const LIVE_ID = "DT-tgYAT0g33lAVOWNooneHz"

enableAutoUnmount(afterEach)

describe("watchTaskChipPreview", () => {
  it("delegates chip hover enter/leave and ignores internal pointer transitions within the same chip", async () => {
    const show = vi.fn()
    const leave = vi.fn()

    const Host = defineComponent({
      setup() {
        const areaRef = useTemplateRef<HTMLDivElement>("area")
        watchTaskChipPreview(areaRef, {show, leave})
        return () =>
          h("div", {ref: "area"}, [
            h("button", {type: "button", "data-task-chip": LIVE_ID}, [h("span", "ooneHz")]),
          ])
      },
    })

    const wrapper = mount(Host, {attachTo: document.body})
    await nextTick()
    const chip = (wrapper.element as HTMLElement).querySelector<HTMLElement>("[data-task-chip]")!
    const inner = chip.firstElementChild!

    chip.dispatchEvent(new PointerEvent("pointerover", {bubbles: true, pointerType: "mouse"}))
    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toBe(LIVE_ID)
    expect(show.mock.calls[0][2]).toBe(chip)

    inner.dispatchEvent(new PointerEvent("pointerout", {bubbles: true, relatedTarget: chip}))
    expect(leave).not.toHaveBeenCalled()

    chip.dispatchEvent(new PointerEvent("pointerout", {bubbles: true, pointerType: "mouse"}))
    expect(leave).toHaveBeenCalledTimes(1)
    expect(leave.mock.calls[0][1]).toBe(chip)
  })

  it("delegates daily://task/ links only when includeTaskLinks is enabled and ignores invalid task links", async () => {
    const show = vi.fn()
    const leave = vi.fn()

    const Host = defineComponent({
      props: {includeTaskLinks: Boolean},
      setup(props) {
        const areaRef = useTemplateRef<HTMLDivElement>("area")
        watchTaskChipPreview(areaRef, () => ({show, leave, includeTaskLinks: props.includeTaskLinks}))
        return () =>
          h("div", {ref: "area"}, [
            h("a", {href: `daily://task/${LIVE_ID}`}, "Linked task"),
            h("a", {href: "daily://task/not-valid"}, "Invalid link"),
          ])
      },
    })

    const disabled = mount(Host, {props: {includeTaskLinks: false}, attachTo: document.body})
    await nextTick()
    disabled.element.querySelector("a")!.dispatchEvent(new PointerEvent("pointerover", {bubbles: true, pointerType: "mouse"}))
    expect(show).not.toHaveBeenCalled()

    const enabled = mount(Host, {props: {includeTaskLinks: true}, attachTo: document.body})
    await nextTick()
    const [validLink, invalidLink] = Array.from((enabled.element as HTMLElement).querySelectorAll("a"))
    validLink.dispatchEvent(new PointerEvent("pointerover", {bubbles: true, pointerType: "mouse"}))
    validLink.dispatchEvent(new PointerEvent("pointerout", {bubbles: true, pointerType: "mouse"}))
    invalidLink.dispatchEvent(new PointerEvent("pointerover", {bubbles: true, pointerType: "mouse"}))

    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toBe(LIVE_ID)
    expect(show.mock.calls[0][2]).toBe(validLink)
    expect(leave).toHaveBeenCalledTimes(1)
    expect(leave.mock.calls[0][1]).toBe(validLink)
  })
})
