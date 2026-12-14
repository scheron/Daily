import {ipcMain} from "electron"

import {createAssistantWindow} from "@main/windows/assistant.window"
import {OPEN_ASSISTANT_TASK_CHANNEL} from "@shared/constants/assistant"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"

import type {BrowserWindow} from "electron"

export function setupAssistantIPC(
  getAssistantWindow: () => BrowserWindow | null,
  setAssistantWindow: (window: BrowserWindow | null) => void,
  openTaskInMain: (taskId: string) => void,
) {
  ipcMain.on(OPEN_ASSISTANT_TASK_CHANNEL, ({sender, senderFrame}, taskId: unknown) => {
    const assistant = getAssistantWindow()
    if (!assistant || assistant.isDestroyed() || assistant.webContents !== sender || !senderFrame || senderFrame !== sender.mainFrame) return
    if (isAssistantTaskId(taskId)) openTaskInMain(taskId)
  })

  ipcMain.on("assistant:open", () => {
    const existing = getAssistantWindow()

    if (existing && !existing.isDestroyed()) {
      existing.show()
      existing.focus()
      return
    }

    const assistantWindow = createAssistantWindow()
    setAssistantWindow(assistantWindow)

    assistantWindow.on("closed", () => setAssistantWindow(null))
  })
}
