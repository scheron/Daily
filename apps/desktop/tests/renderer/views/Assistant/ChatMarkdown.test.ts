import {ref} from "vue"
import {describe, expect, it, vi} from "vitest"

import {useAiSession} from "@/stores/ai/composables/useAiSession"
import {flushPromises, mount} from "@vue/test-utils"
import ChatMessage from "../../../../src/renderer/src/ui/views/Assistant/{fragments}/ChatMessage"
import ChatMarkdown from "../../../../src/renderer/src/ui/views/Assistant/{fragments}/ChatMessage/{fragments}/ChatMarkdown/ChatMarkdown.vue"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

import type {AgentTurnSnapshot, AIMessage} from "@shared/types/ai"

vi.mock("@/stores/ai", () => ({useAiStore: () => ({})}))

const FIRST_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const SECOND_ID = "DT-abCdEfGhIjKlMnOpQr012"

function mountReply(text: string, taskLinks = true) {
  return mount(ChatMarkdown, {props: {text, taskLinks}})
}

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

describe("Assistant reply task links [assistant#task-links]", () => {
  it("activates each same-title link with its exact case-sensitive task ID", async () => {
    const bridge = mockBridgeIPC()
    const reply = mountReply(`[Review](daily://task/${FIRST_ID}) and [Review](daily://task/${SECOND_ID})`)
    const links = reply.findAll("a")

    expect(links.map((link) => link.text())).toEqual(["Review", "Review"])
    for (const link of links) {
      const click = new MouseEvent("click", {bubbles: true, cancelable: true})
      expect(link.element.dispatchEvent(click)).toBe(false)
    }
    expect(bridge.send.mock.calls).toEqual([
      ["assistant:open-task", FIRST_ID],
      ["assistant:open-task", SECOND_ID],
    ])
    reply.unmount()
  })

  it("links a standalone ID in bold text before punctuation", () => {
    const reply = mountReply(`Found **${FIRST_ID}**.`)
    expect(reply.findAll("strong a").map((link) => link.attributes("href"))).toEqual([`daily://task/${FIRST_ID}`])
    expect(reply.text()).toBe(`Found ${FIRST_ID}.`)
    reply.unmount()
  })

  it("links a whole ID across formatting boundaries and keeps its inline styles", () => {
    const reply = mountReply(`DT-**${FIRST_ID.slice(3)} and** *${SECOND_ID.slice(0, 5)}*${SECOND_ID.slice(5)}.`)
    const links = reply.findAll("a[href]")
    expect(links.map((link) => [link.text(), link.attributes("href")])).toEqual([
      [FIRST_ID, `daily://task/${FIRST_ID}`],
      [SECOND_ID, `daily://task/${SECOND_ID}`],
    ])
    expect(links[0].get("strong").text()).toBe(FIRST_ID.slice(3))
    expect(links[1].get("em").text()).toBe(SECOND_ID.slice(0, 5))
    expect(reply.text()).toBe(`${FIRST_ID} and ${SECOND_ID}.`)
    reply.unmount()
  })

  it("leaves partial and embedded IDs, plain titles, code and existing link labels alone", () => {
    const reply = mountReply(
      [
        `Review ${FIRST_ID.slice(0, -1)} _x${FIRST_ID}_ ${FIRST_ID}Long ${FIRST_ID}_old old-${FIRST_ID} prefix**${FIRST_ID}**suffix`,
        `\`${FIRST_ID}\` [${FIRST_ID}](https://example.com)`,
        `\`\`\`text\n${FIRST_ID}\n\`\`\``,
      ].join("\n\n"),
    )
    expect(reply.findAll("a").map((link) => link.attributes("href"))).toEqual(["https://example.com"])
    expect(reply.find("code").text()).toBe(FIRST_ID)
    reply.unmount()
  })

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
    const wrappers = replies.map((message) => mount(ChatMessage, {props: {message}, global: {directives: {tooltip: () => {}}}}))
    expect(wrappers.map((reply) => reply.findAll("a[href]").map((link) => link.text()))).toEqual([[FIRST_ID], []])
    wrappers.forEach((reply) => reply.unmount())
  })

  it("enables task links in the final reply returned without a streaming event", () => {
    mockBridgeIPC()
    const message = {id: "msg_1", role: "assistant", content: FIRST_ID, timestamp: Date.now()} satisfies AIMessage
    const reply = mount(ChatMessage, {props: {message}, global: {directives: {tooltip: () => {}}}})
    expect(reply.findAll("a[href]").map((link) => link.text())).toEqual([FIRST_ID])
    reply.unmount()
  })

  it("keeps malformed task destinations and task references outside final replies inert", () => {
    const text = `[Partial](daily://task/${FIRST_ID.slice(0, -1)}) [Query](daily://task/${FIRST_ID}?x=1) [Title](daily://task/${FIRST_ID}) ${SECOND_ID}`
    const reply = mountReply(text)
    expect(reply.findAll("a[href]").map((link) => link.text())).toEqual(["Title", SECOND_ID])
    reply.unmount()

    const reasoning = mountReply(text, false)
    expect(reasoning.findAll("a[href]")).toEqual([])
    reasoning.unmount()
  })
})
