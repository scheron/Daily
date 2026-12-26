// @ts-nocheck
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it} from "vitest"

import {mockBridgeIPC} from "../../helpers/bridgeIPC"

describe("uiStore", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  async function getStore() {
    const {useUiStore} = await import("../../../src/renderer/src/stores/ui/ui.store")
    const store = useUiStore()
    await new Promise((r) => setTimeout(r, 0))
    return store
  }

  it("toggleCalendarDock_TC-10_flips_with_no_argument_and_sets_with_one", async () => {
    const store = await getStore()

    expect(store.isCalendarDockExpanded).toBe(false)
    store.toggleCalendarDock()
    expect(store.isCalendarDockExpanded).toBe(true)
    store.toggleCalendarDock()
    expect(store.isCalendarDockExpanded).toBe(false)
    store.toggleCalendarDock(true)
    expect(store.isCalendarDockExpanded).toBe(true)
    store.toggleCalendarDock(false)
    expect(store.isCalendarDockExpanded).toBe(false)
  })
})
