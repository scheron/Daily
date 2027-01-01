// @vitest-environment happy-dom
import {defineComponent, h} from "vue"
import {createMemoryHistory, createRouter} from "vue-router"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {useAppBootstrap} from "@/composables/useAppBootstrap"
import {useTasksStore} from "@/stores/tasks"
import {enableAutoUnmount, flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Changeset} from "@daily/core"

const LIVE_ID = "DT-AbCdEfGhIjKlMnOpQr012"

enableAutoUnmount(afterEach)

describe("useAppBootstrap", () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it("bootstraps task stores and live storage changes on the Assistant route before signalling renderer ready", async () => {
    const callOrder: string[] = []
    let onStorageChanged: ((changeset: Changeset) => Promise<void> | void) | null = null

    const bridge = mockBridgeIPC({
      "app:renderer-ready": vi.fn(() => {
        callOrder.push("renderer-ready")
      }),
      "storage:on-changed": vi.fn((cb: (changeset: Changeset) => void) => {
        callOrder.push("storage:on-changed")
        onStorageChanged = cb
        return vi.fn()
      }),
      "branches:get-many": vi.fn().mockImplementation(async () => {
        callOrder.push("branches")
        return []
      }),
      "tasks:get-all": vi.fn().mockImplementation(async () => {
        callOrder.push("tasks")
        return [makeTask({id: LIVE_ID, status: "todo"})]
      }),
      "tags:get-many": vi.fn().mockImplementation(async () => {
        callOrder.push("tags")
        return []
      }),
      "milestones:get-many": vi.fn().mockImplementation(async () => {
        callOrder.push("milestones")
        return []
      }),
      "relations:get-all": vi.fn().mockImplementation(async () => {
        callOrder.push("relations")
        return []
      }),
      "ai:get-current-session": vi.fn().mockResolvedValue({turns: []}),
      "ai:on-event": vi.fn(() => vi.fn()),
      "ai:on-confirmation-required": vi.fn(() => vi.fn()),
      "ai:on-confirmation-resolved": vi.fn(() => vi.fn()),
      "ai:check-connection": vi.fn().mockResolvedValue(true),
      "ai:list-models": vi.fn().mockResolvedValue([]),
      "ai:local-list-models": vi.fn().mockResolvedValue([]),
      "ai:local-get-disk-usage": vi.fn().mockResolvedValue({total: 0, models: {}}),
      "ai:local-get-state": vi.fn().mockResolvedValue({status: "not_installed"}),
      "ai:on-local-state-changed": vi.fn(() => vi.fn()),
      "ai:on-local-download-progress": vi.fn(() => vi.fn()),
      "ai:on-local-catalog-changed": vi.fn(() => vi.fn()),
    })

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{path: "/assistant", name: "Assistant", component: {template: "<div />"}}],
    })
    await router.push("/assistant")
    await router.isReady()

    const Host = defineComponent({
      setup() {
        useAppBootstrap()
        return () => h("div")
      },
    })

    mount(Host, {global: {plugins: [router]}})
    await flushPromises()

    expect(bridge["storage:on-changed"]).toHaveBeenCalledTimes(1)
    expect(bridge["branches:get-many"]).toHaveBeenCalled()
    expect(bridge["tasks:get-all"]).toHaveBeenCalled()
    expect(bridge["tags:get-many"]).toHaveBeenCalled()
    expect(bridge["milestones:get-many"]).toHaveBeenCalled()
    expect(bridge["relations:get-all"]).toHaveBeenCalled()

    const readyIndex = callOrder.indexOf("renderer-ready")
    expect(readyIndex).toBeGreaterThan(-1)
    for (const step of ["storage:on-changed", "branches", "tasks", "tags", "milestones", "relations"]) {
      expect(callOrder.indexOf(step)).toBeGreaterThan(-1)
      expect(callOrder.indexOf(step)).toBeLessThan(readyIndex)
    }

    const tasksStore = useTasksStore()
    expect(tasksStore.findTaskById(LIVE_ID)?.status).toBe("todo")

    await onStorageChanged!({
      tasks: {upserted: [makeTask({id: LIVE_ID, status: "done", updatedAt: "2030-01-02T00:00:00Z"})]},
    })
    expect(tasksStore.findTaskById(LIVE_ID)?.status).toBe("done")
  })
})
