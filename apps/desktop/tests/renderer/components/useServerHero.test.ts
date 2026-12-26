import {defineComponent, h, ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useStorageStore} from "@/stores/storage"
import {useSyncServerStore} from "@/stores/sync-server"
import {useServerHero} from "@/ui/views/Settings/{fragments}/SyncSettings/{fragments}/ServerDetails/{fragments}/ServerHero/composables/useServerHero"
import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeBinding} from "../../helpers/syncServerFixtures"

import type {ServerBindingView} from "@daily/protocol"

function createBinding(overrides: Partial<ServerBindingView> = {}): ServerBindingView {
  return makeBinding(overrides) as ServerBindingView
}

describe("useServerHero", () => {
  let unmount: (() => void) | null = null

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    unmount?.()
    unmount = null
    vi.restoreAllMocks()
  })

  async function mountServerHero(bindingOverrides: Partial<ServerBindingView> = {}, bridgeOverrides: Record<string, unknown> = {}) {
    const binding = ref<ServerBindingView>(createBinding(bindingOverrides))
    const bridge = mockBridgeIPC({
      "storage-sync:get-status": vi.fn().mockResolvedValue("synced"),
      "storage-sync:get-remote-states": vi.fn().mockResolvedValue([]),
      "sync-server:get-state": vi.fn().mockResolvedValue({
        binding: binding.value,
        revoked: false,
        mismatch: null,
        connection: "connected",
      }),
      "sync-server:list-membership": vi.fn().mockResolvedValue({devices: [], enrollmentWindow: null}),
      "sync-server:list-agents": vi.fn().mockResolvedValue({agents: [], agentWindow: null}),
      "sync-server:disconnect": vi.fn().mockResolvedValue(undefined),
      ...bridgeOverrides,
    })

    let state!: ReturnType<typeof useServerHero>
    const wrapper = mount(
      defineComponent({
        setup() {
          state = useServerHero(binding)
          return () => h("div")
        },
      }),
    )
    unmount = () => wrapper.unmount()

    await flushPromises()

    return {
      ...state,
      binding,
      bridge,
      storageStore: useStorageStore(),
      syncServerStore: useSyncServerStore(),
    }
  }

  it("prioritizes unreachable Reconnecting over a sync error and lets onRetry invoke sync-server:retry", async () => {
    const {statusTone, statusLabel, isStatusBusy, onRetry, bridge} = await mountServerHero(
      {},
      {
        "storage-sync:get-status": vi.fn().mockResolvedValue("error"),
        "storage-sync:get-remote-states": vi
          .fn()
          .mockResolvedValue([{id: "daily-server", label: "Server", lastSyncAt: null, lastError: "fetch failed"}]),
        "sync-server:get-state": vi.fn().mockResolvedValue({
          binding: createBinding(),
          revoked: false,
          mismatch: null,
          connection: "unreachable",
        }),
      },
    )

    expect(statusTone.value).toBe("warn")
    expect(statusLabel.value).toBe("Reconnecting…")
    expect(isStatusBusy.value).toBe(true)

    await onRetry()
    expect(bridge["sync-server:retry"]).toHaveBeenCalledTimes(1)
  })

  it("prioritizes Access revoked above unreachable and sync error, and falls back through error, inactive, syncing, and synced", async () => {
    const {statusTone, statusLabel, isStatusBusy, storageStore, syncServerStore} = await mountServerHero()

    expect(statusTone.value).toBe("ok")
    expect(statusLabel.value).toBe("Connected")
    expect(isStatusBusy.value).toBe(false)

    storageStore.status = "inactive"
    expect(statusTone.value).toBe("idle")
    expect(statusLabel.value).toBe("Connected")
    expect(isStatusBusy.value).toBe(false)

    storageStore.status = "syncing"
    expect(statusTone.value).toBe("ok")
    expect(statusLabel.value).toBe("Connected")
    expect(isStatusBusy.value).toBe(true)

    storageStore.status = "error"
    expect(statusTone.value).toBe("error")
    expect(statusLabel.value).toBe("Sync error")
    expect(isStatusBusy.value).toBe(false)

    syncServerStore.connection = "unreachable"
    expect(statusTone.value).toBe("warn")
    expect(statusLabel.value).toBe("Reconnecting…")
    expect(isStatusBusy.value).toBe(true)

    syncServerStore.isRevoked = true
    expect(statusTone.value).toBe("error")
    expect(statusLabel.value).toBe("Access revoked")
  })

  it("derives roleLabel for parent, approved child, and unapproved or unknown roles", async () => {
    const {binding, roleLabel} = await mountServerHero({role: "parent"})
    expect(roleLabel.value).toBe("This Mac owns it")

    binding.value = createBinding({role: "child", approvedBy: "Gate Mac"})
    expect(roleLabel.value).toBe("Approved by Gate Mac")

    binding.value = createBinding({role: "child", approvedBy: null})
    expect(roleLabel.value).toBeNull()

    binding.value = createBinding({role: null})
    expect(roleLabel.value).toBeNull()
  })

  it("computes mismatchMessage for server behind app, server ahead of app, and null when aligned", async () => {
    const {mismatchMessage, syncServerStore} = await mountServerHero()
    expect(mismatchMessage.value).toBeNull()

    syncServerStore.mismatch = {appProtocol: 3, serverProtocol: 2}
    expect(mismatchMessage.value).toContain("daily-server upgrade")
    expect(mismatchMessage.value).toContain("protocol 3")
    expect(mismatchMessage.value).toContain("protocol 2")

    syncServerStore.mismatch = {appProtocol: 2, serverProtocol: 3}
    expect(mismatchMessage.value).toContain("Update Daily on this Mac")
    expect(mismatchMessage.value).toContain("protocol 3")
    expect(mismatchMessage.value).toContain("protocol 2")
  })

  it("tracks isRetrying during onRetry and resets it even when retry rejects", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const deferred = Promise.withResolvers<void>()
    const {isRetrying, onRetry} = await mountServerHero({}, {"sync-server:retry": vi.fn().mockReturnValue(deferred.promise)})

    const pending = onRetry()
    expect(isRetrying.value).toBe(true)

    deferred.reject(new Error("offline"))
    await pending

    expect(isRetrying.value).toBe(false)
    expect(consoleError).toHaveBeenCalled()
  })

  it("tracks isDisconnecting during onDisconnect and resets it after completion", async () => {
    const deferred = Promise.withResolvers<void>()
    const disconnect = vi.fn().mockReturnValue(deferred.promise)
    const {isDisconnecting, onDisconnect} = await mountServerHero({}, {"sync-server:disconnect": disconnect})

    const pending = onDisconnect()
    expect(isDisconnecting.value).toBe(true)

    deferred.resolve()
    await pending

    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(isDisconnecting.value).toBe(false)
  })
})
