// @vitest-environment happy-dom
// @ts-nocheck
import {beforeEach, describe, expect, it, vi} from "vitest"

import {toAcceleratorKeyCaps} from "../../../../src/renderer/src/utils/shortcuts/toAcceleratorKeyCaps"
import {toShortcutKeys} from "../../../../src/renderer/src/utils/shortcuts/toShortcutKeys"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

describe("toAcceleratorKeyCaps", () => {
  let isMac = true

  beforeEach(() => {
    isMac = true
    mockBridgeIPC({"platform:is-mac": vi.fn(() => isMac)})
  })

  it("shows Control as ⌃ on macOS", () => {
    expect(toAcceleratorKeyCaps("Control+Space")).toEqual(["⌃", "Space"])
    expect(toAcceleratorKeyCaps("Control+Alt+Space")).toEqual(["⌃", "⌥", "Space"])
    expect(toAcceleratorKeyCaps("Control+Shift+A")).toEqual(["⌃", "⇧", "A"])
  })

  it("shows Control as Ctrl elsewhere", () => {
    isMac = false

    expect(toAcceleratorKeyCaps("Control+Shift+A")).toEqual(["Ctrl", "Shift", "A"])
  })

  it("maps punctuation, Return, and Escape to their keycap symbols", () => {
    expect(toAcceleratorKeyCaps("CmdOrCtrl+N")).toEqual(["⌘", "N"])
    expect(toAcceleratorKeyCaps("CmdOrCtrl+Shift+A")).toEqual(["⌘", "⇧", "A"])
    expect(toAcceleratorKeyCaps("CmdOrCtrl+,")).toEqual(["⌘", ","])
    expect(toAcceleratorKeyCaps("CmdOrCtrl+`")).toEqual(["⌘", "`"])
    expect(toAcceleratorKeyCaps("CmdOrCtrl+Enter")).toEqual(["⌘", "↵"])
    expect(toAcceleratorKeyCaps("Escape")).toEqual(["Esc"])
  })

  it("keeps rendering the app's own CmdOrCtrl shortcuts the same", () => {
    expect(toShortcutKeys("ui:open-search-panel")).toBe("⌘ F")
    expect(toShortcutKeys("ui:open-assistant-panel")).toBe("⌘ ⇧ A")

    isMac = false

    expect(toShortcutKeys("ui:open-search-panel")).toBe("Ctrl F")
    expect(toShortcutKeys("ui:open-assistant-panel")).toBe("Ctrl Shift A")
  })
})
