// @vitest-environment happy-dom
import {createPinia, disposePinia} from "pinia"
import {expect, it, vi} from "vitest"

import {getToday} from "@daily/std"

import SearchModal from "@/ui/overlays/SearchModal/SearchModal.vue"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {TaskSearchRequest} from "@daily/protocol"

it.each(["Escape", "backdrop"])("discards a date draft on %s without closing search or changing the applied filter", async (dismissal) => {
  const search = vi.fn(async (request: TaskSearchRequest) => {
    expect(() => structuredClone(request)).not.toThrow()
    return {items: [], total: 0, revision: "undated"}
  })
  mockBridgeIPC({"search:page": search})
  const closeOnEscape = vi.fn()
  document.addEventListener("keydown", closeOnEscape)
  const pinia = createPinia()
  const wrapper = mount(SearchModal, {attachTo: document.body, global: {plugins: [pinia], directives: {tooltip: {}}}})

  try {
    const dateGroup = wrapper.get('button[aria-expanded="false"]')
    await dateGroup.trigger("click")
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Undated")!
      .trigger("click")
    expect(search.mock.lastCall?.[0].plannedDate).toEqual({kind: "undated"})

    const rangeButton = wrapper.findAll("button").find((button) => button.text() === "Range")!
    await rangeButton.trigger("click")
    const popup = wrapper.get('[role="dialog"][aria-label="Choose planned date"]')
    const day = popup.get(`[data-drop-day="${getToday()}"]`)
    await day.trigger("click")
    expect(search).toHaveBeenCalledTimes(1)

    if (dismissal === "Escape") {
      await day.trigger("keydown", {key: "Escape"})
    } else {
      const backdrop = wrapper.get('[role="dialog"][aria-label="Search tasks"] > div')
      await backdrop.trigger("pointerdown")
      await backdrop.trigger("click")
      expect(wrapper.emitted("close")).toBeUndefined()
      await backdrop.trigger("click")
      expect(wrapper.emitted("close")).toHaveLength(1)
    }
    expect(closeOnEscape).not.toHaveBeenCalled()
    expect(popup.element.isConnected).toBe(false)
    expect(dateGroup.text()).toContain("Undated")

    expect(search).toHaveBeenCalledTimes(1)
  } finally {
    wrapper.unmount()
    disposePinia(pinia)
    document.removeEventListener("keydown", closeOnEscape)
  }
})
