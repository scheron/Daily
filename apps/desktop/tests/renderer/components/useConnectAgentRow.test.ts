import {defineComponent, h} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useConnectAgentRow} from "@/ui/views/Settings/{fragments}/SyncSettings/{fragments}/ServerDetails/{fragments}/ConnectAgentRow/composables/useConnectAgentRow"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeAgentWindow, makeBinding} from "../../helpers/syncServerFixtures"

describe("useConnectAgentRow", () => {
  let unmount: (() => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    unmount?.()
    unmount = null
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function mountConnectAgentRow(bridgeOverrides: Record<string, unknown> = {}) {
    const bridge = mockBridgeIPC({
      "sync-server:get-state": vi.fn().mockResolvedValue({binding: makeBinding(), revoked: false, mismatch: null, connection: "connected"}),
      "sync-server:on-approval-requested": vi.fn(),
      "sync-server:get-pending-approval": vi.fn().mockResolvedValue(null),
      "sync-server:on-agent-requested": vi.fn(),
      "sync-server:list-membership": vi.fn().mockResolvedValue({devices: [], enrollmentWindow: null}),
      "sync-server:list-agents": vi.fn().mockResolvedValue({agents: [], agentWindow: null}),
      "sync-server:open-agent-window": vi.fn().mockResolvedValue(makeAgentWindow()),
      "sync-server:close-agent-window": vi.fn().mockResolvedValue(undefined),
      "sync-server:get-pending-agent-request": vi.fn().mockResolvedValue(null),
      ...bridgeOverrides,
    })

    let state!: ReturnType<typeof useConnectAgentRow>
    const wrapper = mount(
      defineComponent({
        setup() {
          state = useConnectAgentRow()
          return () => h("div")
        },
      }),
    )
    unmount = () => wrapper.unmount()

    await vi.advanceTimersByTimeAsync(0)

    return {
      ...state,
      bridge,
      unmount: () => {
        wrapper.unmount()
        unmount = null
      },
    }
  }

  it("exposes waiting state, all four agent guides with interpolated mcpUrl, default open claude-code, and 5:00 countdown", async () => {
    const listAgentsMock = vi.fn().mockResolvedValue({
      agents: [],
      agentWindow: makeAgentWindow({
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        agentAddress: "http://127.0.0.1:8787/mcp",
        isThisMac: true,
      }),
    })

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})

    expect(state.isWaiting.value).toBe(true)
    expect(state.openAgentId.value).toBe("claude-code")
    expect(state.countdownLabel.value).toBe("5:00")
    expect(state.agents.value.map((agent) => agent.name)).toEqual(["Claude Code", "Claude", "ChatGPT", "Codex"])

    const claudeCode = state.agents.value.find((agent) => agent.id === "claude-code")
    expect(claudeCode?.steps).toEqual([
      {text: "Run in the terminal", copy: "claude mcp add --transport http daily http://127.0.0.1:8787/mcp"},
      {text: "Then, inside Claude Code", copy: "/mcp"},
      {text: "Pick daily, then Authenticate"},
    ])

    const codex = state.agents.value.find((agent) => agent.id === "codex")
    expect(codex?.steps.map((step) => step.copy).filter(Boolean)).toEqual([
      "codex mcp add daily --url http://127.0.0.1:8787/mcp",
      "codex mcp login daily",
    ])

    const serialized = JSON.stringify(state.agents.value)
    expect(serialized).not.toContain("<address>")
  })

  it("toggles one agent accordion open at a time and closes it when toggled again", async () => {
    const state = await mountConnectAgentRow({
      "sync-server:list-agents": vi.fn().mockResolvedValue({
        agents: [],
        agentWindow: makeAgentWindow({agentAddress: "http://127.0.0.1:8787/mcp", isThisMac: true}),
      }),
    })

    expect(state.openAgentId.value).toBe("claude-code")

    state.onToggle("codex")
    expect(state.openAgentId.value).toBe("codex")

    state.onToggle("codex")
    expect(state.openAgentId.value).toBeNull()
  })

  it("stays idle without polling while another Mac owns the agent window", async () => {
    const listAgentsMock = vi.fn().mockResolvedValue({
      agents: [],
      agentWindow: makeAgentWindow({isThisMac: false}),
    })

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    const callsAfterMount = listAgentsMock.mock.calls.length

    expect(state.isWaiting.value).toBe(false)
    expect(state.expiresAt.value).toBeNull()

    await vi.advanceTimersByTimeAsync(10_000)
    expect(listAgentsMock.mock.calls.length).toBe(callsAfterMount)
  })

  it("closes the agent window on cancel and refreshes agents so waiting ends", async () => {
    const callOrder: string[] = []
    let listAgentsCalls = 0
    const listAgentsMock = vi.fn().mockImplementation(() => {
      listAgentsCalls += 1
      callOrder.push("list-agents")
      if (listAgentsCalls === 1) return Promise.resolve({agents: [], agentWindow: makeAgentWindow()})
      return Promise.resolve({agents: [], agentWindow: null})
    })
    const closeAgentWindowMock = vi.fn().mockImplementation(() => {
      callOrder.push("close-agent-window")
      return Promise.resolve()
    })

    const state = await mountConnectAgentRow({
      "sync-server:list-agents": listAgentsMock,
      "sync-server:close-agent-window": closeAgentWindowMock,
    })
    expect(state.isWaiting.value).toBe(true)

    await state.onCancel()

    expect(closeAgentWindowMock).toHaveBeenCalledTimes(1)
    expect(callOrder).toEqual(["list-agents", "close-agent-window", "list-agents"])
    expect(state.isWaiting.value).toBe(false)
  })

  it("polls list-agents every 3 seconds while this Mac's window is open", async () => {
    const listAgentsMock = vi.fn().mockResolvedValue({agents: [], agentWindow: makeAgentWindow()})

    await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    const callsAtMount = listAgentsMock.mock.calls.length

    await vi.advanceTimersByTimeAsync(9_000)

    expect(listAgentsMock.mock.calls.length).toBe(callsAtMount + 3)
  })

  it("stops polling once a re-read reports no agent window", async () => {
    let calls = 0
    const listAgentsMock = vi.fn().mockImplementation(() => {
      calls += 1
      if (calls === 1) return Promise.resolve({agents: [], agentWindow: makeAgentWindow()})
      return Promise.resolve({agents: [], agentWindow: null})
    })

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    expect(state.isWaiting.value).toBe(true)

    await vi.advanceTimersByTimeAsync(3_000)
    expect(state.isWaiting.value).toBe(false)

    const callsAfterStop = listAgentsMock.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000)
    expect(listAgentsMock.mock.calls.length).toBe(callsAfterStop)
  })

  it("stops polling once the agent window moves to another Mac", async () => {
    let calls = 0
    const listAgentsMock = vi.fn().mockImplementation(() => {
      calls += 1
      if (calls === 1) return Promise.resolve({agents: [], agentWindow: makeAgentWindow()})
      return Promise.resolve({agents: [], agentWindow: makeAgentWindow({isThisMac: false})})
    })

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    expect(state.isWaiting.value).toBe(true)

    await vi.advanceTimersByTimeAsync(3_000)
    expect(state.isWaiting.value).toBe(false)

    const callsAfterStop = listAgentsMock.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000)
    expect(listAgentsMock.mock.calls.length).toBe(callsAfterStop)
  })

  it("stops polling after the countdown's expiry re-read reports no window", async () => {
    const startWindow = makeAgentWindow({expiresAt: new Date(Date.now() + 4_500).toISOString()})
    let calls = 0
    const listAgentsMock = vi.fn().mockImplementation(() => {
      calls += 1
      if (calls <= 2) return Promise.resolve({agents: [], agentWindow: startWindow})
      return Promise.resolve({agents: [], agentWindow: null})
    })

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    const callsAtMount = listAgentsMock.mock.calls.length

    await vi.advanceTimersByTimeAsync(5_000)

    expect(listAgentsMock.mock.calls.length).toBe(callsAtMount + 2)
    expect(state.isWaiting.value).toBe(false)

    const callsAfterExpiry = listAgentsMock.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000)
    expect(listAgentsMock.mock.calls.length).toBe(callsAfterExpiry)
  })

  it("stops polling once unmounted", async () => {
    const listAgentsMock = vi.fn().mockResolvedValue({agents: [], agentWindow: makeAgentWindow()})

    const state = await mountConnectAgentRow({"sync-server:list-agents": listAgentsMock})
    const callsAtMount = listAgentsMock.mock.calls.length

    state.unmount()

    await vi.advanceTimersByTimeAsync(30_000)
    expect(listAgentsMock.mock.calls.length).toBe(callsAtMount)
  })
})
