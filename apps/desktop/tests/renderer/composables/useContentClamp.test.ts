// @vitest-environment happy-dom
import {effectScope, nextTick, ref} from "vue"
import {afterEach, describe, expect, it, vi} from "vitest"

import {installFakeResizeObserver, stubLayout} from "../../helpers/resizeObserver"

const {deliverResizeToObserved} = installFakeResizeObserver()

async function settle() {
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await nextTick()
}

describe("useContentClamp", () => {
  let scope: ReturnType<typeof effectScope> | null = null

  afterEach(() => {
    scope?.stop()
    scope = null
    vi.restoreAllMocks()
  })

  it("clamps strictly past the 200px threshold only while minimizable", async () => {
    const {useContentClamp} = await import("../../../src/renderer/src/composables/useContentClamp")
    const element = document.createElement("div")
    const elementRef = ref<HTMLElement | null>(element)
    const minimizable = ref(true)

    scope = effectScope()
    const {shouldClamp} = scope.run(() => useContentClamp(elementRef, minimizable))!

    stubLayout(element, {scrollHeight: 200})
    deliverResizeToObserved()
    await settle()
    expect(shouldClamp.value).toBe(false)

    stubLayout(element, {scrollHeight: 201})
    deliverResizeToObserved()
    await settle()
    expect(shouldClamp.value).toBe(true)

    minimizable.value = false
    await nextTick()
    expect(shouldClamp.value).toBe(false)
  })

  it("registers a ResizeObserver only while minimizable and unobserves when disabled", async () => {
    const {useContentClamp} = await import("../../../src/renderer/src/composables/useContentClamp")
    const observe = vi.spyOn(window.ResizeObserver.prototype, "observe")
    const unobserve = vi.spyOn(window.ResizeObserver.prototype, "unobserve")
    const element = document.createElement("div")
    const elementRef = ref<HTMLElement | null>(element)
    const minimizable = ref(false)

    scope = effectScope()
    scope.run(() => useContentClamp(elementRef, minimizable))
    await nextTick()

    expect(observe).not.toHaveBeenCalledWith(element)

    minimizable.value = true
    await nextTick()
    expect(observe).toHaveBeenCalledWith(element)

    minimizable.value = false
    await nextTick()
    expect(unobserve).toHaveBeenCalledWith(element)
  })
})
