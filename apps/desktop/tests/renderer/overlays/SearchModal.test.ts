// @vitest-environment happy-dom
import {defineComponent, h, nextTick} from "vue"
import {createPinia, disposePinia} from "pinia"
import {expect, it, vi} from "vitest"

import {getToday} from "@daily/std"

import ModalProvider from "@/ui/overlays/ModalProvider/ModalProvider.vue"
import {useSearchModal} from "@/ui/overlays/SearchModal"
import {DOMWrapper, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Changeset} from "@daily/core"
import type {TaskSearchPage, TaskSearchRequest} from "@daily/protocol"

it.each(["Escape in calendar", "Escape on body", "backdrop"])(
  "discards a date draft on %s without closing search or changing the applied filter",
  async (dismissal) => {
    const search = vi.fn(async (request: TaskSearchRequest) => {
      expect(() => structuredClone(request)).not.toThrow()
      return {items: [], total: 0, revision: "undated"}
    })
    mockBridgeIPC({"search:page": search})
    const pinia = createPinia()
    const wrapper = mountSearch(pinia)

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

it("retries a failed refresh after the last page without clearing filters or results", async () => {
  const results = Array.from({length: 31}, (_, index) => ({
    task: makeTask({id: `task-${index}`, content: `Result ${index + 1}`, scheduled: null, status: "backlog"}),
    branch: null,
    score: 0,
  }))
  const request = vi.fn(
    async ({offset = 0, limit = 30}: TaskSearchRequest): Promise<TaskSearchPage> => ({
      items: results.slice(offset, offset + limit),
      total: results.length,
      revision: "unchanged",
    }),
  )
  const subscribe = vi.fn<(callback: (changeset: Changeset) => void) => void>()
  mockBridgeIPC({"search:page": request, "storage:on-changed": subscribe})
  const pinia = createPinia()
  const wrapper = mountSearch(pinia)
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
  try {
    await wrapper.get("button").trigger("click")
    const dialog = new DOMWrapper(document.body).get('[role="dialog"][aria-label="Search tasks"]')
    await dialog.get('button[aria-expanded="false"]').trigger("click")
    const undated = dialog.findAll("button").find((button) => button.text() === "Undated")!
    await undated.trigger("click")
    await flushPromises()
    await dialog
      .findAll("button")
      .find((button) => button.text() === "Load more")!
      .trigger("click")
    await flushPromises()
    const visibleResults = dialog.findAll("article").map((article) => article.text())
    expect(visibleResults).toHaveLength(31)
    expect(dialog.text()).not.toContain("Load more")

    request.mockRejectedValueOnce(new Error("Refresh failed"))
    const [[broadcast]] = subscribe.mock.calls
    broadcast({tasks: {removed: ["outside"]}})
    await flushPromises()
    expect(dialog.text()).toContain("Couldn’t refresh results")
    expect(dialog.text()).not.toContain("Couldn’t load more results")
    expect(dialog.text()).toContain("31 tasks")
    expect(dialog.findAll("article").map((article) => article.text())).toEqual(visibleResults)

    const retry = Promise.withResolvers<TaskSearchPage>()
    request.mockImplementationOnce(() => retry.promise)
    await dialog
      .findAll("button")
      .find((button) => button.text() === "Retry")!
      .trigger("click")
    expect(request).toHaveBeenLastCalledWith(expect.objectContaining({plannedDate: {kind: "undated"}, offset: 0, revision: "unchanged"}))
    expect(dialog.findAll("article").map((article) => article.text())).toEqual(visibleResults)

    retry.resolve({items: results.slice(0, 30), total: results.length, revision: "unchanged"})
    await flushPromises()
    expect(dialog.text()).not.toContain("Couldn’t refresh results")
    expect(dialog.findAll("article").map((article) => article.text())).toEqual(visibleResults)
    expect(undated.attributes("aria-pressed")).toBe("true")
  } finally {
    wrapper.unmount()
    disposePinia(pinia)
    consoleError.mockRestore()
  }
})

function mountSearch(pinia: ReturnType<typeof createPinia>) {
  return mount(
    defineComponent({
      setup() {
        const {toggle} = useSearchModal()
        return () => [h("button", {onClick: toggle}, "Open search"), h(ModalProvider)]
      },
    }),
    {attachTo: document.body, global: {plugins: [pinia], directives: {tooltip: {}}}},
  )
}
