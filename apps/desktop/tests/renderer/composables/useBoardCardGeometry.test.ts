import {effectScope} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {flushPromises} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"

import type {FontSize, TaskView} from "@daily/protocol"

describe("useBoardCardGeometry", () => {
  let scope: ReturnType<typeof effectScope> | null = null
  let bridge: ReturnType<typeof mockBridgeIPC>

  beforeEach(() => {
    bridge = mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
    vi.useRealTimers()
  })

  async function setup(taskView?: TaskView, fontSize: FontSize = "normal") {
    const {useSettingsStore} = await import("../../../src/renderer/src/stores/settings")
    const {useBoardCardGeometry} = await import("../../../src/renderer/src/composables/useBoardCardGeometry")

    const settings = useSettingsStore()
    await flushPromises()
    const current = settings.settings!
    settings.settings = {
      ...current,
      appearance: taskView === undefined ? {...current.appearance} : {...current.appearance, taskView},
      typography: {...current.typography, fontSize},
    }

    scope = effectScope()
    const geometry = scope.run(() => useBoardCardGeometry())!
    return {geometry, settings}
  }

  it.each<[FontSize, number, number]>([
    ["small", 93.6, 99.6],
    ["normal", 108, 114],
    ["large", 122.4, 128.4],
  ])("scales compact card height and step at %s font size and returns to regular dimensions", async (fontSize, height, step) => {
    const {geometry, settings} = await setup("compact", fontSize)

    expect(geometry.isCompact.value).toBe(true)
    expect(geometry.cardHeight.value).toBeCloseTo(height)
    expect(geometry.cardStep.value).toBeCloseTo(step)

    settings.settings!.appearance.taskView = "regular"

    expect(geometry.isCompact.value).toBe(false)
    expect(geometry.cardHeight.value).toBe(200)
    expect(geometry.cardStep.value).toBe(206)
  })

  it("defaults to regular when unset or unknown and persists compact through settings:save", async () => {
    const {geometry, settings} = await setup(undefined, "large")

    expect(geometry.taskView.value).toBe("regular")
    expect(geometry.isCompact.value).toBe(false)
    expect(geometry.cardHeight.value).toBe(200)
    expect(geometry.cardStep.value).toBe(206)

    settings.settings!.appearance.taskView = "unknown" as TaskView
    expect(geometry.taskView.value).toBe("regular")

    vi.useFakeTimers()
    geometry.taskView.value = "compact"
    expect(settings.settings!.appearance.taskView).toBe("compact")
    expect(geometry.isCompact.value).toBe(true)
    expect(geometry.cardHeight.value).toBeCloseTo(122.4)

    await vi.advanceTimersByTimeAsync(300)
    expect(bridge["settings:save"]).toHaveBeenCalledWith({appearance: {taskView: "compact"}})
  })
})
