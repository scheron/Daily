// @vitest-environment happy-dom
import {defineComponent, h, nextTick, shallowRef} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useTasksStore} from "@/stores/tasks"
import {useTaskPreview} from "@/ui/common/(misc)/TaskPreviewPopup/composables/useTaskPreview"
import {enableAutoUnmount, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

const LIVE_ID = "DT-tgYAT0g33lAVOWNooneHz"
const DELETED_ID = "DT-bbbbbbbbbbbbbbbbbbbbb"

enableAutoUnmount(afterEach)

describe("useTaskPreview", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ""
  })

  function mountPreview() {
    const previewElement = shallowRef<HTMLElement | null>(document.createElement("div"))
    let api!: ReturnType<typeof useTaskPreview>

    const Host = defineComponent({
      setup() {
        api = useTaskPreview(previewElement, null, "top")
        return () => h("div")
      },
    })

    mount(Host, {attachTo: document.body})
    return api
  }

  it("opens preview after hover delay, cancels hide on hold, and hides on leave delay or Escape", async () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, content: "Previewed task", status: "in_progress"})]

    const api = mountPreview()
    const anchor = document.createElement("button")
    document.body.append(anchor)

    api.showPreview(LIVE_ID, new PointerEvent("pointerover", {pointerType: "mouse"}), anchor)
    await vi.advanceTimersByTimeAsync(300)
    expect(api.previewTask.value).toBeNull()

    await vi.advanceTimersByTimeAsync(50)
    await nextTick()
    expect(api.previewTask.value?.id).toBe(LIVE_ID)

    api.leavePreview(new PointerEvent("pointerout", {pointerType: "mouse"}), anchor)
    await vi.advanceTimersByTimeAsync(150)
    api.holdPreview()
    await vi.advanceTimersByTimeAsync(300)
    expect(api.previewTask.value?.id).toBe(LIVE_ID)

    document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true, cancelable: true}))
    await nextTick()
    expect(api.previewTask.value).toBeNull()
  })

  it("does not expose soft-deleted tasks as previewTask", async () => {
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: DELETED_ID, deletedAt: "2026-01-02T00:00:00.000Z"})]

    const api = mountPreview()
    const anchor = document.createElement("button")
    document.body.append(anchor)

    api.showPreview(DELETED_ID, new PointerEvent("pointerover", {pointerType: "mouse"}), anchor)
    await vi.advanceTimersByTimeAsync(350)
    await nextTick()

    expect(api.previewTask.value).toBeNull()
    expect(api.isPreviewVisible.value).toBe(false)
  })
})
