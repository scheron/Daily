// @vitest-environment happy-dom
import {defineComponent, h, nextTick} from "vue"
import {createPinia, disposePinia} from "pinia"
import {expect, it, vi} from "vitest"

import {getToday} from "@daily/std"

import ModalProvider from "@/ui/overlays/ModalProvider/ModalProvider.vue"
import {useSearchModal} from "@/ui/overlays/SearchModal"
import {DOMWrapper, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {TaskSearchRequest} from "@daily/protocol"

it.each(["Escape in calendar", "Escape on body", "backdrop"])(
  "discards a date draft on %s without closing search or changing the applied filter",
  async (dismissal) => {
    const search = vi.fn(async (request: TaskSearchRequest) => {
      expect(() => structuredClone(request)).not.toThrow()
      return {items: [], total: 0, revision: "undated"}
    })
    mockBridgeIPC({"search:page": search})
    const pinia = createPinia()
    const wrapper = mount(
      defineComponent({
        setup() {
          const {toggle} = useSearchModal()
          return () => [h("button", {onClick: toggle}, "Open search"), h(ModalProvider)]
        },
      }),
      {attachTo: document.body, global: {plugins: [pinia], directives: {tooltip: {}}}},
    )

    try {
      await wrapper.get("button").trigger("click")
      const body = new DOMWrapper(document.body)
      const dialogSelector = '[role="dialog"][aria-label="Search tasks"]'
      const dialog = body.get(dialogSelector)
      const dateGroup = dialog.get('button[aria-expanded="false"]')
      await dateGroup.trigger("click")
      await dialog
        .findAll("button")
        .find((button) => button.text() === "Undated")!
        .trigger("click")
      expect(search.mock.lastCall?.[0].plannedDate).toEqual({kind: "undated"})

      const rangeButton = dialog.findAll("button").find((button) => button.text() === "Range")!
      await rangeButton.trigger("click")
      const popup = dialog.get('[role="dialog"][aria-label="Choose planned date"]')
      const day = popup.get<HTMLButtonElement>(`[data-drop-day="${getToday()}"]`)
      await day.trigger("click")
      expect(search).toHaveBeenCalledTimes(1)

      if (dismissal === "Escape in calendar") {
        await day.trigger("keydown", {key: "Escape"})
      } else if (dismissal === "Escape on body") {
        day.element.focus()
        day.element.blur()
        expect(document.activeElement).toBe(document.body)
        await body.trigger("keydown", {key: "Escape"})
      } else {
        const backdrop = dialog.get("[data-modal-backdrop]")
        await backdrop.trigger("pointerdown")
        await backdrop.trigger("click")
      }
      expect(body.find(dialogSelector).exists()).toBe(true)
      expect(popup.element.isConnected).toBe(false)
      expect(dateGroup.text()).toContain("Undated")

      expect(search).toHaveBeenCalledTimes(1)
      if (dismissal === "backdrop") await dialog.get("[data-modal-backdrop]").trigger("click")
      else await body.trigger("keydown", {key: "Escape"})
      await nextTick()
      expect(body.find(dialogSelector).exists()).toBe(false)
    } finally {
      wrapper.unmount()
      disposePinia(pinia)
    }
  },
)
