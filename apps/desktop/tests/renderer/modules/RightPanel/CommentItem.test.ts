import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useBaseModal} from "@/composables/useBaseModal"
import {useTasksStore} from "@/stores/tasks"
import CommentItem from "@/ui/modules/RightPanel/{fragments}/Comments/{fragments}/CommentItem"
import {enableAutoUnmount, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask, makeTaskComment} from "../../../helpers/taskFixtures"

enableAutoUnmount(afterEach)

describe("CommentItem", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function setup(content: string) {
    const bridge = mockBridgeIPC({"shell:open-external": vi.fn().mockResolvedValue(true)})
    const wrapper = mount(CommentItem, {props: {comment: makeTaskComment({content})}, attachTo: document.body, global: {directives: {tooltip: {}}}})
    await nextTick()
    return {wrapper, bridge}
  }

  it("requests editing only through Edit, including on long comments", async () => {
    const {wrapper} = await setup("One\nTwo\nThree\nFour\nFive\nSix\nSeven")
    await wrapper.trigger("click")
    expect(wrapper.emitted("edit")).toBeUndefined()
    await wrapper.get('[aria-label="Edit comment"]').trigger("click")
    expect(wrapper.emitted("edit")).toEqual([[expect.any(MouseEvent)]])
    expect(wrapper.emitted("remove")).toBeUndefined()
  })

  it("waits for confirmation before requesting removal", async () => {
    const {wrapper} = await setup("Keep until confirmed")
    await wrapper.get('[aria-label="Delete comment"]').trigger("click")
    expect(wrapper.emitted("remove")).toBeUndefined()
    expect(wrapper.emitted("edit")).toBeUndefined()
  })

  it("keeps links external and images zoomable without requesting an edit", async () => {
    const {wrapper, bridge} = await setup("[docs](https://example.com)\n![attachment](daily://file/example)")
    await wrapper.get('[href="https://example.com"]').trigger("click")
    expect(bridge["shell:open-external"]).toHaveBeenCalledWith("https://example.com")

    await wrapper.get('[alt="attachment"]').trigger("click")
    const modal = useBaseModal("image-preview")
    expect(modal.stack.value.find((item) => item.id === "image-preview")?.props.src).toBe("daily://file/example")
    modal.remove("image-preview")
    expect(wrapper.emitted("edit")).toBeUndefined()
  })

  it("retries a failed attachment without requesting an edit", async () => {
    const {wrapper} = await setup("![attachment](daily://file/example)")
    vi.useFakeTimers()
    const image = wrapper.get('[alt="attachment"]')
    for (let retry = 0; retry < 3; retry++) {
      await image.trigger("error")
      await vi.advanceTimersByTimeAsync(2000)
    }
    await image.trigger("error")
    await wrapper.get('[type="button"]').trigger("click")
    expect(wrapper.get('[alt="attachment"]').attributes("src")).toMatch(/^daily:\/\/file\/example\?retry=\d+$/)
    expect(wrapper.emitted("edit")).toBeUndefined()
  })

  it("renders live task IDs as interactive chips and emits open-task without requesting an edit", async () => {
    const targetId = "DT-tgYAT0g33lAVOWNooneHz"
    useTasksStore().tasks = [makeTask({id: targetId, content: "Referenced task", status: "in_progress"})]
    const {wrapper} = await setup(`See ${targetId}`)

    await wrapper.get(`[data-task-chip="${targetId}"]`).trigger("click")
    expect(wrapper.emitted("open-task")).toEqual([[targetId]])
    expect(wrapper.emitted("edit")).toBeUndefined()
  })
})
