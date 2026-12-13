// @vitest-environment happy-dom
// @ts-nocheck
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, expect, it} from "vitest"

import {groupTasksByDay} from "@daily/protocol"

import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

const SRC = "../../../src/renderer/src"

beforeEach(() => {
  mockBridgeIPC()
  setActivePinia(createPinia())
})

it("offers search filters for every true status and finds Ready to Merge without a query", async () => {
  const task = makeTask({status: "ready_to_merge", content: "Ready to ship"})
  mockBridgeIPC({
    async "search:page"({statuses}) {
      const items = statuses.includes(task.status) ? [{task, branch: null, score: 0}] : []
      return {items, total: items.length, revision: "filtered"}
    },
  })
  const {default: SearchModal} = await import(`${SRC}/ui/overlays/SearchModal/SearchModal.vue`)
  const wrapper = mount(SearchModal, {global: {directives: {tooltip: {}}}})
  try {
    const statusFilter = wrapper.findAll('button[aria-expanded="false"]').find((button) => button.text().startsWith("Status"))
    await statusFilter.trigger("click")
    const options = wrapper.get(`[id="${statusFilter.attributes("aria-controls")}"]`).findAll("button[aria-pressed]")
    expect(options.map((button) => button.text())).toEqual([
      "Backlog",
      "To Do",
      "Ready for Agent",
      "In Progress",
      "Ready to Merge",
      "Done",
      "Cancelled",
    ])
    await options.find((button) => button.text() === "Ready to Merge").trigger("click")
    await flushPromises()
    expect(wrapper.get("article").text()).toContain("Ready to ship")
  } finally {
    wrapper.unmount()
  }
})

it("renders seven real calendar counts in Agents and groups them in Normal", async () => {
  const {useSettingsStore} = await import(`${SRC}/stores/settings`)
  const settings = useSettingsStore()
  await new Promise((resolve) => setTimeout(resolve))
  settings.settings = {appearance: {boardMode: "agents"}}
  const {default: Calendar} = await import(`${SRC}/ui/common/(calendars)/TaskCalendar/TaskCalendar.vue`)
  const tasks = ["todo", "ready_for_agent", "ready_to_merge", "in_progress", "done", "cancelled"].map((status, i) =>
    makeTask({id: String(i), status, orderIndex: i}),
  )
  const wrapper = mount(Calendar, {
    props: {days: groupTasksByDay({tasks, tags: []}), selectedDate: "2030-01-02"},
    global: {directives: {tooltip: {}}},
  })
  const count = (label) => {
    const counter = wrapper.find(`[aria-label='${label}']`)
    return counter.exists() ? counter.text() : undefined
  }
  expect(count("To Do: 1")).toBe("1")
  expect(count("Ready for Agent: 1")).toBe("1")
  expect(count("Ready to Merge: 1")).toBe("1")
  expect(count("Cancelled: 1")).toBe("1")
  settings.settings = {appearance: {boardMode: "normal"}}
  await wrapper.vm.$nextTick()
  expect(count("Backlog: 1")).toBe("1")
  expect(count("In Progress: 2")).toBe("2")
  expect(wrapper.find("[aria-label='Ready for Agent: 1']").exists()).toBe(false)
  wrapper.unmount()
})

it("lets a dated Ready task clear its day in the calendar", async () => {
  const {default: Calendar} = await import(`${SRC}/ui/common/(calendars)/TaskCalendar/TaskCalendar.vue`)
  const wrapper = mount(Calendar, {props: {days: [], selectedDate: "2030-01-02", allowClear: true}, global: {directives: {tooltip: {}}}})
  const clear = wrapper.findAll("button").find((button) => button.text() === "Clear date")
  expect(clear).toBeDefined()
  await clear.trigger("click")
  expect(wrapper.emitted("clear-date")).toEqual([[]])
  wrapper.unmount()
})
