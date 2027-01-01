import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useTasksStore} from "@/stores/tasks"
import ChatMessage from "@/ui/views/Assistant/{fragments}/ChatMessage"
import ChatMarkdown from "@/ui/views/Assistant/{fragments}/ChatMessage/{fragments}/ChatMarkdown"
import {enableAutoUnmount, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {stubClipboard} from "../../../helpers/clipboard"
import {makeTask} from "../../../helpers/taskFixtures"

import type {AIMessage} from "@shared/types/ai"

const LIVE_ID = "DT-AbCdEfGhIjKlMnOpQr012"
const DELETED_ID = "DT-DeLeTeDtAsKiD00000001"

const clipboard = stubClipboard()

enableAutoUnmount(afterEach)

function makeMessage(overrides: Partial<AIMessage> = {}): AIMessage {
  return {
    id: "msg-1",
    role: "assistant",
    content: `Check ${LIVE_ID}`,
    timestamp: Date.now(),
    status: "complete",
    ...overrides,
  }
}

describe("Assistant chat task chips", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it("updates ChatMarkdown chips live on store changes and opens both chips and linked titles via IPC", async () => {
    const bridge = mockBridgeIPC()
    const tasksStore = useTasksStore()
    tasksStore.tasks = [
      makeTask({id: LIVE_ID, status: "in_progress"}),
      makeTask({id: DELETED_ID, status: "todo", deletedAt: "2030-01-02T00:00:00Z"}),
    ]

    const wrapper = mount(ChatMarkdown, {
      props: {
        text: `See ${LIVE_ID} and [Deleted Task](daily://task/${DELETED_ID} "Tip")`,
        taskLinks: true,
      },
    })

    const root = wrapper.element as HTMLElement
    const chip = root.querySelector<HTMLElement>("[data-task-chip]")
    expect(chip?.dataset.taskChip).toBe(LIVE_ID)
    expect(chip?.getAttribute("aria-label")).toBe("Open task pQr012 (In Progress)")

    chip!.dispatchEvent(new MouseEvent("click", {bubbles: true, button: 0}))
    const link = root.querySelector<HTMLAnchorElement>("a")
    link!.dispatchEvent(new MouseEvent("click", {bubbles: true, button: 0}))

    expect(bridge.send.mock.calls).toEqual([
      ["assistant:open-task", LIVE_ID],
      ["assistant:open-task", DELETED_ID],
    ])

    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "done"})]
    await nextTick()
    expect(root.querySelector<HTMLElement>("[data-task-chip]")?.getAttribute("aria-label")).toBe("Open task pQr012 (Done)")

    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "done", deletedAt: "2030-01-02T00:00:00Z"})]
    await nextTick()
    expect(root.querySelector("[data-task-chip]")).toBeNull()
    expect(wrapper.text()).toContain(LIVE_ID)
  })

  it("renders live chips in user messages, opens tasks on click, and preserves raw copy text", async () => {
    const bridge = mockBridgeIPC({
      "ai:get-current-session": vi.fn().mockResolvedValue({turns: []}),
      "ai:on-event": vi.fn(() => vi.fn()),
      "ai:on-confirmation-required": vi.fn(() => vi.fn()),
      "ai:on-confirmation-resolved": vi.fn(() => vi.fn()),
      "ai:on-local-state-changed": vi.fn(() => vi.fn()),
      "ai:on-local-download-progress": vi.fn(() => vi.fn()),
      "ai:on-local-catalog-changed": vi.fn(() => vi.fn()),
    })
    const tasksStore = useTasksStore()
    tasksStore.tasks = [makeTask({id: LIVE_ID, status: "todo"})]

    const rawText = `Look at ${LIVE_ID} and \`${LIVE_ID}\``
    const wrapper = mount(ChatMessage, {
      props: {message: makeMessage({role: "user", content: rawText})},
      global: {directives: {tooltip: () => {}}},
    })

    const root = wrapper.element as HTMLElement
    const chips = root.querySelectorAll<HTMLElement>("[data-task-chip]")
    expect(chips).toHaveLength(1)
    expect(chips[0].dataset.taskChip).toBe(LIVE_ID)
    expect(chips[0].getAttribute("aria-label")).toBe("Open task pQr012 (To Do)")

    chips[0].dispatchEvent(new MouseEvent("click", {bubbles: true, button: 0}))
    expect(bridge.send).toHaveBeenCalledWith("assistant:open-task", LIVE_ID)

    await wrapper.get('[aria-label="Copy message"]').trigger("click")
    expect(clipboard.read()).toBe(rawText)
  })
})
