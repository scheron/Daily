import {ref} from "vue"
import {describe, expect, it, vi} from "vitest"

import {useAiSession} from "@/stores/ai/composables/useAiSession"
import {canLinkTasks} from "@/ui/views/Assistant/{fragments}/ChatMessage/utils/canLinkTasks"
import {flushPromises} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

import type {AgentTurnSnapshot, AIMessage} from "@shared/types/ai"

const FIRST_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"

function makeTurn(overrides: Partial<AgentTurnSnapshot> = {}): AgentTurnSnapshot {
  return {
    id: "turn",
    userMessage: "Find the task",
    startedAt: Date.now(),
    finishedAt: Date.now(),
    status: "completed",
    segments: [],
    toolCalls: [],
    finalMessage: `Found **${FIRST_ID}**.`,
    ...overrides,
  }
}

describe("canLinkTasks", () => {
  it("enables task links only on successful replies restored from the session", async () => {
    mockBridgeIPC({
      "ai:get-current-session": vi.fn().mockResolvedValue({
        turns: [makeTurn(), makeTurn({id: "failed", status: "failed", finalMessage: null, error: `Couldn't load ${SECOND_ID}`})],
      }),
    })
    const messages = ref<AIMessage[]>([])
    useAiSession({messages, chatTimeStarted: ref(null)})
    await flushPromises()

    const replies = messages.value.filter((message) => message.role === "assistant")
    expect(replies.map((message) => canLinkTasks(message))).toEqual([true, false])
  })

  it("enables task links for complete or non-streaming replies and disables them for streaming, failed, or cancelled replies", () => {
    expect(canLinkTasks({status: undefined})).toBe(true)
    expect(canLinkTasks({status: "complete"})).toBe(true)
    expect(canLinkTasks({status: "streaming"})).toBe(false)
    expect(canLinkTasks({status: "failed"})).toBe(false)
    expect(canLinkTasks({status: "cancelled"})).toBe(false)
  })

  it("lets explicit isFinalReply override the message status", () => {
    expect(canLinkTasks({status: "complete", isFinalReply: false})).toBe(false)
    expect(canLinkTasks({status: "failed", isFinalReply: true})).toBe(true)
  })
})
