import {describe, expect, it} from "vitest"

import {openTaskLink} from "@/ui/views/Assistant/{fragments}/ChatMessage/{fragments}/ChatMarkdown/utils/openTaskLink"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

const FIRST_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"

describe("openTaskLink", () => {
  it("activates valid daily task links with exact case-sensitive task IDs and signals default prevention", () => {
    const bridge = mockBridgeIPC()

    expect(openTaskLink(`daily://task/${FIRST_ID}`, {taskLinks: true, button: 0})).toBe(true)
    expect(openTaskLink(`daily://task/${SECOND_ID}`, {taskLinks: true, button: 1})).toBe(true)

    expect(bridge.send.mock.calls).toEqual([
      ["assistant:open-task", FIRST_ID],
      ["assistant:open-task", SECOND_ID],
    ])
  })

  it("ignores non-task destinations and missing hrefs without preventing default or sending IPC", () => {
    const bridge = mockBridgeIPC()

    expect(openTaskLink("https://example.com", {taskLinks: true, button: 0})).toBe(false)
    expect(openTaskLink("daily://file/DF-1", {taskLinks: true, button: 0})).toBe(false)
    expect(openTaskLink(null, {taskLinks: true, button: 0})).toBe(false)
    expect(openTaskLink(undefined, {taskLinks: true, button: 0})).toBe(false)

    expect(bridge.send).not.toHaveBeenCalled()
  })

  it("intercepts daily task links without sending IPC when taskLinks is disabled, on right-click, or for malformed IDs", () => {
    const bridge = mockBridgeIPC()

    expect(openTaskLink(`daily://task/${FIRST_ID}`, {taskLinks: false, button: 0})).toBe(true)
    expect(openTaskLink(`daily://task/${FIRST_ID}`, {taskLinks: true, button: 2})).toBe(true)
    expect(openTaskLink(`daily://task/${FIRST_ID.slice(0, -1)}`, {taskLinks: true, button: 0})).toBe(true)
    expect(openTaskLink(`daily://task/${FIRST_ID}?x=1`, {taskLinks: true, button: 0})).toBe(true)

    expect(bridge.send).not.toHaveBeenCalled()
  })
})
