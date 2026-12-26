import {defineComponent, h, nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useConnectionIndicator} from "@/ui/modules/ActionsDock/{fragments}/ConnectionIndicator/composables/useConnectionIndicator"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeBinding} from "../../../helpers/syncServerFixtures"

import type {ServerConnectionStatus} from "@daily/protocol"

type SetupOptions = {
  provider?: "server" | "icloud"
  connection?: ServerConnectionStatus
  status?: "inactive" | "idle" | "syncing" | "error"
  lastError?: string | null
}

describe("useConnectionIndicator — sync server connection state machine", () => {
  let host: ReturnType<typeof mountIndicator> | null = null
  let bridge: ReturnType<typeof mockBridgeIPC>
  let onConnectionChanged: ((next: ServerConnectionStatus) => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
    onConnectionChanged = null
  })

  afterEach(() => {
    host?.unmount()
    host = null
    vi.useRealTimers()
  })

  function mountIndicator() {
    return mount(
      defineComponent({
        setup() {
          return useConnectionIndicator()
        },
        render() {
          return h("div")
        },
      }),
    )
  }

  async function settle() {
    await vi.advanceTimersByTimeAsync(0)
    await nextTick()
  }

  async function setup({provider = "server", connection = "unreachable", status = "inactive", lastError = null}: SetupOptions = {}) {
    bridge = mockBridgeIPC({
      "storage-sync:get-status": vi.fn().mockResolvedValue(status),
      "storage-sync:get-remote-states": vi.fn().mockResolvedValue([{id: "daily-server", label: "Server", lastSyncAt: null, lastError}]),
      "settings:load": vi.fn().mockResolvedValue({
        sync: {iCloud: {enabled: provider === "icloud"}, server: {enabled: provider === "server", binding: makeBinding()}},
        branch: {activeId: "main"},
      }),
      "sync-server:get-state": vi.fn().mockResolvedValue({binding: makeBinding(), revoked: false, mismatch: null, connection}),
      "sync-server:on-revoked": vi.fn(),
      "sync-server:on-protocol-mismatch-changed": vi.fn(),
      "sync-server:on-role-changed": vi.fn(),
      "sync-server:on-agents-accepted-changed": vi.fn(),
      "sync-server:on-connection-changed": vi.fn((callback: (next: ServerConnectionStatus) => void) => {
        onConnectionChanged = callback
        return () => {}
      }),
      "sync-server:list-membership": vi.fn().mockResolvedValue({devices: [], enrollmentWindow: null}),
      "sync-server:list-agents": vi.fn().mockResolvedValue({agents: [], agentWindow: null}),
    })
    setActivePinia(createPinia())

    host = mountIndicator()
    await settle()
    return host.vm
  }

  it("shows nothing while another provider syncs", async () => {
    const vm = await setup({provider: "icloud", connection: "unreachable"})

    expect(vm.connectionState).toBeNull()
  })

  it("shows connecting until the first answer, then Connected for two and a half seconds", async () => {
    const vm = await setup({connection: "connecting"})
    expect(vm.connectionState).toBe("connecting")

    onConnectionChanged?.("connected")
    await settle()
    expect(vm.connectionState).toBe("settled")
    expect(vm.settledLabel).toBe("Connected")

    await vi.advanceTimersByTimeAsync(2499)
    expect(vm.connectionState).toBe("settled")
    expect(vm.settledLabel).toBe("Connected")

    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(vm.connectionState).toBeNull()
    expect(vm.settledLabel).toBeNull()
  })

  it("shows Connected when the app opens on a server that already answered", async () => {
    const vm = await setup({connection: "connected"})

    expect(vm.connectionState).toBe("settled")
    expect(vm.settledLabel).toBe("Connected")

    await vi.advanceTimersByTimeAsync(2500)
    await settle()
    expect(vm.connectionState).toBeNull()
  })

  it("shows reconnecting while the server does not answer, and Reconnected on the answer after it", async () => {
    const vm = await setup({connection: "unreachable"})
    expect(vm.connectionState).toBe("reconnecting")

    onConnectionChanged?.("connected")
    await settle()
    expect(vm.connectionState).toBe("settled")
    expect(vm.settledLabel).toBe("Reconnected")

    await vi.advanceTimersByTimeAsync(2500)
    await settle()
    expect(vm.connectionState).toBeNull()
  })

  it("shows sync-error with its reason while the server answers but sync fails, and retries from there", async () => {
    const vm = await setup({connection: "connected", status: "error", lastError: "The request timed out"})

    expect(vm.connectionState).toBe("sync-error")
    expect(vm.serverSyncError).toBe("The request timed out")

    await vm.onRetry()

    expect(bridge["sync-server:retry"]).toHaveBeenCalledTimes(1)
  })

  it("asks main to retry the server when retrying from an unreachable state", async () => {
    const vm = await setup({connection: "unreachable"})

    await vm.onRetry()

    expect(bridge["sync-server:retry"]).toHaveBeenCalledTimes(1)
  })
})
