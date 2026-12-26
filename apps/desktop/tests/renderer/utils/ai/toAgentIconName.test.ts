import {describe, expect, it} from "vitest"

import {toAgentIconName} from "../../../../src/renderer/src/utils/ai/toAgentIconName"

describe("toAgentIconName", () => {
  it("maps known agent names case-insensitively with trimming and falls back to ai", () => {
    expect(toAgentIconName("Claude Code")).toBe("claude-code")
    expect(toAgentIconName("  claude code  ")).toBe("claude-code")
    expect(toAgentIconName("Claude")).toBe("claude")
    expect(toAgentIconName("ChatGPT")).toBe("openai")
    expect(toAgentIconName("CHATGPT")).toBe("openai")
    expect(toAgentIconName("Codex")).toBe("codex")
    expect(toAgentIconName("  CODEX  ")).toBe("codex")
    expect(toAgentIconName("Antigravity")).toBe("antigravity")
    expect(toAgentIconName("Google Antigravity")).toBe("antigravity")
    expect(toAgentIconName("Google Antigravity Remote")).toBe("antigravity")
    expect(toAgentIconName("Qoder")).toBe("qoder")
    expect(toAgentIconName("Cursor")).toBe("ai")
    expect(toAgentIconName("Claude Evil")).toBe("ai")
    expect(toAgentIconName("codex-fork")).toBe("ai")
  })
})
