import type {IconName} from "@/types/icons"

export function toAgentIconName(agentName: string): IconName {
  switch (agentName.trim().toLowerCase()) {
    case "claude code":
      return "claude-code"
    case "claude":
      return "claude"
    case "chatgpt":
      return "openai"
    case "codex":
      return "codex"
    case "antigravity":
    case "google antigravity":
    case "google antigravity remote":
      return "antigravity"
    case "qoder":
      return "qoder"
    default:
      return "ai"
  }
}
