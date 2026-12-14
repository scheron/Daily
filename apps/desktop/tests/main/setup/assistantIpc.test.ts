import {describe, expect, it, vi} from "vitest"

import {setupAssistantIPC} from "../../../src/main/setup/ipc/assistant"

import type {BrowserWindow} from "electron"

vi.mock("@main/windows/assistant.window", () => ({createAssistantWindow: vi.fn()}))

const ipc = vi.hoisted(() => ({on: vi.fn()}))
vi.mock("electron", () => ({ipcMain: ipc}))

describe("Assistant task navigation IPC [assistant#task-links]", () => {
  it("forwards only a full task ID from the Assistant window's main frame", () => {
    const openTask = vi.fn()
    const sender = {mainFrame: {}}
    const assistant = {webContents: sender, isDestroyed: () => false} as unknown as BrowserWindow

    setupAssistantIPC(() => assistant, vi.fn(), openTask)
    const open = ipc.on.mock.calls.find(([channel]) => channel === "assistant:open-task")?.[1]
    const id = "DT-AbCdEfGhIjKlMnOpQr012"

    open?.({sender: {mainFrame: sender.mainFrame}, senderFrame: sender.mainFrame}, id)
    open?.({sender, senderFrame: {}}, id)
    for (const invalid of [null, {id}, id.toLowerCase(), id.slice(0, -1), id + "\n", `daily://task/${id}`]) {
      open?.({sender, senderFrame: sender.mainFrame}, invalid)
    }
    expect(openTask).not.toHaveBeenCalled()

    open?.({sender, senderFrame: sender.mainFrame}, id)
    expect(openTask).toHaveBeenCalledExactlyOnceWith(id)
  })
})
