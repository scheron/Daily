// @vitest-environment happy-dom
import {defineComponent, effectScope, h, nextTick, ref} from "vue"
import {afterEach, describe, expect, it, vi} from "vitest"

import {mount} from "@vue/test-utils"
import {useBatchedResizeObserver} from "../../../src/renderer/src/composables/useBatchedResizeObserver"
import {installFakeResizeObserver} from "../../helpers/resizeObserver"

const {deliverResize} = installFakeResizeObserver()

describe("useBatchedResizeObserver", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("reads_TC-11_every_measure_before_writing_any_and_stops_touching_a_measure_once_its_owner_unmounts", async () => {
    const order: string[] = []
    const targetA = document.createElement("div")
    const targetB1 = document.createElement("div")
    const targetB2 = document.createElement("div")

    let readACalls = 0
    let writeACalls = 0

    function readA() {
      readACalls++
      order.push("read:A")
      return "a-value"
    }
    function writeA(value: string) {
      writeACalls++
      order.push(`write:A:${value}`)
    }
    function readB() {
      order.push("read:B")
      return "b-value"
    }
    function writeB(value: string) {
      order.push(`write:B:${value}`)
    }

    const hostA = mount(
      defineComponent({
        setup() {
          useBatchedResizeObserver([targetA], {read: readA, write: writeA})
          return () => h("div")
        },
      }),
    )
    const hostB = mount(
      defineComponent({
        setup() {
          useBatchedResizeObserver([targetB1, targetB2], {read: readB, write: writeB})
          return () => h("div")
        },
      }),
    )
    await nextTick()

    deliverResize(targetA, targetB1, targetB2)

    expect(order).toEqual(["read:A", "read:B", "write:A:a-value", "write:B:b-value"])

    hostA.unmount()
    await nextTick()

    order.length = 0
    deliverResize(targetA)

    expect(order).toEqual([])
    expect(readACalls).toBe(1)
    expect(writeACalls).toBe(1)

    hostB.unmount()
  })

  it("skips null targets and retargets observation when a reactive element changes", async () => {
    const observe = vi.spyOn(window.ResizeObserver.prototype, "observe")
    const unobserve = vi.spyOn(window.ResizeObserver.prototype, "unobserve")
    const first = document.createElement("div")
    const second = document.createElement("div")
    const target = ref<HTMLElement | null>(null)
    const writes: number[] = []
    let count = 0

    const scope = effectScope()
    scope.run(() =>
      useBatchedResizeObserver([target], {
        read: () => ++count,
        write: (value) => writes.push(value),
      }),
    )
    await nextTick()

    expect(observe).not.toHaveBeenCalled()

    target.value = first
    await nextTick()
    expect(observe).toHaveBeenCalledWith(first)
    deliverResize(first)
    expect(writes).toEqual([1])

    target.value = second
    await nextTick()
    expect(unobserve).toHaveBeenCalledWith(first)
    expect(observe).toHaveBeenCalledWith(second)

    deliverResize(first)
    expect(writes).toEqual([1])
    deliverResize(second)
    expect(writes).toEqual([1, 2])

    target.value = null
    await nextTick()
    expect(unobserve).toHaveBeenCalledWith(second)
    deliverResize(second)
    expect(writes).toEqual([1, 2])

    scope.stop()
  })
})
