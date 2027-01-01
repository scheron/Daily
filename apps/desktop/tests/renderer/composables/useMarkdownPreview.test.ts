// @vitest-environment happy-dom
import {defineComponent, h, nextTick, ref, useTemplateRef} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it} from "vitest"

import {useMarkdownPreview} from "@/composables/useMarkdownPreview"
import {useTasksStore} from "@/stores/tasks"
import {enableAutoUnmount, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

const LIVE_ID = "DT-tgYAT0g33lAVOWNooneHz"

enableAutoUnmount(afterEach)

describe("useMarkdownPreview", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  it("renders live task chips when taskChips is enabled and updates reactively on store status and removal", async () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "in_progress"})]
    const taskChips = ref(false)

    const Host = defineComponent({
      setup() {
        const containerRef = useTemplateRef<HTMLDivElement>("container")
        useMarkdownPreview(containerRef, `Check ${LIVE_ID}`, () => ({isCompact: false, taskChips: taskChips.value}))
        return () => h("div", {ref: "container"})
      },
    })

    const wrapper = mount(Host, {attachTo: document.body})
    await nextTick()
    expect(wrapper.element.querySelector("[data-task-chip]")).toBeNull()
    expect(wrapper.element.textContent).toContain(LIVE_ID)

    taskChips.value = true
    await nextTick()
    const root = wrapper.element as HTMLElement
    const chip = root.querySelector<HTMLElement>("[data-task-chip]")
    expect(chip?.dataset.taskChip).toBe(LIVE_ID)
    expect(chip?.getAttribute("aria-label")).toBe("Open task ooneHz (In Progress)")
    expect(chip?.textContent).toBe("ooneHz")

    tasksStore.tasks[0].status = "done"
    await nextTick()
    expect(root.querySelector<HTMLElement>("[data-task-chip]")?.getAttribute("aria-label")).toBe("Open task ooneHz (Done)")

    tasksStore.tasks = []
    await nextTick()
    expect(root.querySelector("[data-task-chip]")).toBeNull()
    expect(root.textContent).toContain(LIVE_ID)
  })
})
