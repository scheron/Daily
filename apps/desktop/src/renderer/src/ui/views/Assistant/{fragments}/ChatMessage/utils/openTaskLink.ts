import {ASSISTANT_TASK_URL_PREFIX, OPEN_ASSISTANT_TASK_CHANNEL} from "@shared/constants/assistant"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"

type OpenTaskLinkOptions = {
  taskLinks?: boolean
  button: number
}

export function openTaskLink(href: string | null | undefined, {taskLinks, button}: OpenTaskLinkOptions): boolean {
  if (!href?.startsWith(ASSISTANT_TASK_URL_PREFIX)) return false

  const id = href.slice(ASSISTANT_TASK_URL_PREFIX.length)
  if (taskLinks && button !== 2 && isAssistantTaskId(id)) window.BridgeIPC.send(OPEN_ASSISTANT_TASK_CHANNEL, id)
  return true
}
