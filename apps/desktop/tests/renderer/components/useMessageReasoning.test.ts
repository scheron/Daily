// @vitest-environment happy-dom
import {defineComponent, h, nextTick, ref} from "vue"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useMessageReasoning} from "@/ui/views/Assistant/{fragments}/ChatMessage/composables/useMessageReasoning"
import {mount} from "@vue/test-utils"

describe("useMessageReasoning", () => {
  let unmount: (() => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    unmount?.()
    unmount = null
    vi.useRealTimers()
  })

  function mountReasoning(initial: {streaming?: boolean; collapsed?: boolean; durationMs?: number} = {}) {
    const streaming = ref<boolean | undefined>(initial.streaming)
    const collapsed = ref<boolean | undefined>(initial.collapsed)
    const durationMs = ref<number | undefined>(initial.durationMs)
    let state!: ReturnType<typeof useMessageReasoning>

    const wrapper = mount(
      defineComponent({
        setup() {
          state = useMessageReasoning({streaming, collapsed, durationMs})
          return () => h("div")
        },
      }),
    )
    unmount = () => wrapper.unmount()

    return {
      ...state,
      streaming,
      collapsed,
      durationMs,
      unmount: () => {
        wrapper.unmount()
        unmount = null
      },
    }
  }

  it("starts collapsed when not streaming and expanded while streaming unless collapsed is set", () => {
    expect(mountReasoning().isOpen.value).toBe(false)
    unmount?.()

    expect(mountReasoning({streaming: true}).isOpen.value).toBe(true)
    unmount?.()

    expect(mountReasoning({streaming: true, collapsed: true}).isOpen.value).toBe(false)
  })

  it("auto-collapses when streaming finishes or collapsed becomes true", async () => {
    const reasoning = mountReasoning({streaming: true})
    expect(reasoning.isOpen.value).toBe(true)

    reasoning.streaming.value = false
    await nextTick()
    expect(reasoning.isOpen.value).toBe(false)

    reasoning.isOpen.value = true
    reasoning.collapsed.value = true
    await nextTick()
    expect(reasoning.isOpen.value).toBe(false)
  })

  it("increments liveSeconds each second while streaming and stops ticking on stop or unmount", async () => {
    const reasoning = mountReasoning({streaming: true})
    expect(reasoning.liveSeconds.value).toBe(0)

    await vi.advanceTimersByTimeAsync(2500)
    expect(reasoning.liveSeconds.value).toBe(2)

    reasoning.streaming.value = false
    await nextTick()
    await vi.advanceTimersByTimeAsync(5000)
    expect(reasoning.liveSeconds.value).toBe(2)

    reasoning.streaming.value = true
    await nextTick()
    await vi.advanceTimersByTimeAsync(1000)
    const valueBeforeUnmount = reasoning.liveSeconds.value
    expect(valueBeforeUnmount).toBeGreaterThan(2)

    reasoning.unmount()
    await vi.advanceTimersByTimeAsync(5000)
    expect(reasoning.liveSeconds.value).toBe(valueBeforeUnmount)
  })

  it("rounds durationMs to whole seconds and returns null when absent or zero", () => {
    const reasoning = mountReasoning({durationMs: 12340})
    expect(reasoning.durationSeconds.value).toBe(12)

    reasoning.durationMs.value = 12500
    expect(reasoning.durationSeconds.value).toBe(13)

    reasoning.durationMs.value = 400
    expect(reasoning.durationSeconds.value).toBe(0)

    reasoning.durationMs.value = 0
    expect(reasoning.durationSeconds.value).toBeNull()

    reasoning.durationMs.value = undefined
    expect(reasoning.durationSeconds.value).toBeNull()
  })
})
