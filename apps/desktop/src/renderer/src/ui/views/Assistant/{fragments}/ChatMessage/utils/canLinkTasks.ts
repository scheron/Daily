import type {AIMessage} from "@shared/types/ai"

export function canLinkTasks(message: Pick<AIMessage, "isFinalReply" | "status">): boolean {
  return message.isFinalReply ?? (message.status === "complete" || message.status === undefined)
}
