import {defineComponent, h, nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, expect, it, vi} from "vitest"

import {useUpdateStore} from "@/stores/update"
import {useWhatsNewBanner} from "@/ui/overlays/WhatsNewBanner/composables/useWhatsNewBanner"
import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {AppUpdateState, WhatsNewReleaseResult} from "@shared/types/update"

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it("waits for visibility before recording the recovered card once", async () => {
  const retryDelay = 1_000
  const {host, recordShown, setWindowVisibility} = mountBannerVM(false, retryDelay)

  try {
    await flushPromises()
    await vi.advanceTimersByTimeAsync(retryDelay)
    expect(host.vm.canShow).toBe(false)
    expect(recordShown).not.toHaveBeenCalled()

    setWindowVisibility(true)
    await nextTick()
    expect(host.vm.canShow).toBe(true)
    expect(host.vm.release?.version).toBe("1.2.0")
    vi.advanceTimersToNextFrame()
    vi.advanceTimersToNextFrame()
    await flushPromises()
    expect(recordShown).toHaveBeenCalledExactlyOnceWith("1.2.0")
  } finally {
    host.unmount()
  }
})

it("waits for a visible main window and an unobstructed paint before recording the card as shown", async () => {
  const {host, recordShown, setWindowVisibility} = mountBannerVM(false)
  const update = useUpdateStore()

  try {
    await flushPromises()
    expect(host.vm.canShow).toBe(false)
    expect(recordShown).not.toHaveBeenCalled()

    setWindowVisibility(true)
    await nextTick()
    expect(host.vm.canShow).toBe(true)
    expect(host.vm.release?.version).toBe("1.2.0")
    vi.advanceTimersToNextFrame()

    update.state = {...update.state, status: "available", availableVersion: "1.3.0"}
    await nextTick()
    vi.advanceTimersToNextFrame()
    expect(host.vm.canShow).toBe(false)
    expect(recordShown).not.toHaveBeenCalled()

    update.dismissPanel()
    await nextTick()
    vi.advanceTimersToNextFrame()
    expect(recordShown).not.toHaveBeenCalled()
    vi.advanceTimersToNextFrame()
    await flushPromises()
    expect(recordShown).toHaveBeenCalledExactlyOnceWith("1.2.0")
    expect(host.vm.canShow).toBe(true)
    expect(host.vm.release?.version).toBe("1.2.0")
  } finally {
    host.unmount()
  }
})

it("does not reintroduce a recorded release after reopening the same window", async () => {
  const {host, recordShown, setWindowVisibility} = mountBannerVM(true)

  try {
    await flushPromises()
    vi.advanceTimersToNextFrame()
    vi.advanceTimersToNextFrame()
    await flushPromises()
    expect(host.vm.canShow).toBe(true)
    expect(host.vm.release?.version).toBe("1.2.0")
    expect(recordShown).toHaveBeenCalledExactlyOnceWith("1.2.0")

    setWindowVisibility(false)
    await nextTick()
    setWindowVisibility(true)
    await nextTick()
    expect(host.vm.canShow).toBe(false)
    expect(host.vm.release).toBeNull()
  } finally {
    host.unmount()
  }
})

function mountBannerVM(initiallyVisible: boolean, retryDelay: number | null = null) {
  vi.useFakeTimers({toFake: ["Date", "setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"]})
  setActivePinia(createPinia())
  let onWindowVisibility: ((visible: boolean) => void) | null = null
  const state: AppUpdateState = {
    status: "idle",
    currentVersion: "1.2.0",
    availableVersion: null,
    availableHash: null,
    source: null,
    downloadProgress: null,
    downloadedAt: null,
    checkedAt: null,
    reason: null,
    installFailure: null,
  }
  const recordShown = vi.fn().mockResolvedValue(true)
  const getRelease = vi.fn<() => Promise<WhatsNewReleaseResult>>().mockResolvedValue({
    version: "1.2.0",
    highlights: ["Shows the release notes after updating."],
    media: [],
    releaseUrl: "https://github.com/scheron/Daily/releases/tag/v1.2.0",
  })
  if (retryDelay !== null) getRelease.mockResolvedValueOnce({retryAt: Date.now() + retryDelay})
  mockBridgeIPC({
    "window:is-visible": vi.fn().mockResolvedValue(initiallyVisible),
    "window:on-visibility-changed": (callback: (visible: boolean) => void) => {
      onWindowVisibility = callback
      return () => {}
    },
    "updates:get-state": vi.fn().mockResolvedValue(state),
    "whats-new:get-release": getRelease,
    "whats-new:mark-shown": recordShown,
  })
  const host = mount(
    defineComponent({
      setup() {
        return useWhatsNewBanner()
      },
      render() {
        return h("div")
      },
    }),
  )

  return {
    host,
    recordShown,
    setWindowVisibility(visible: boolean) {
      onWindowVisibility?.(visible)
    },
  }
}
