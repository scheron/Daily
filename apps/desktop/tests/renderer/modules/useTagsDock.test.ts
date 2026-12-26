import {effectScope, nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, describe, expect, it} from "vitest"

import {useTaskColumns} from "@/composables/tasks/useTaskColumns"
import {useFilterStore} from "@/stores/filter"
import {useSettingsStore} from "@/stores/settings"
import {useTasksStore} from "@/stores/tasks"
import {useTagsDock} from "@/ui/modules/TagsDock/composables/useTagsDock"
import {flushPromises} from "@vue/test-utils"
import {TODAY} from "../../helpers/boardDrag"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask as makeBaseTask} from "../../helpers/taskFixtures"

import type {BoardMode, SettingsView, Tag, Task} from "@daily/protocol"
import type {EffectScope} from "vue"

function makeAppearance(boardMode: BoardMode): SettingsView["appearance"] {
  return {mode: "system", accent: "blue", base: "neutral", taskView: "regular", boardMode}
}

function makeTag(id: string, name = id, branchId = "main"): Tag {
  return {
    id,
    name,
    color: "#000",
    branchId,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  }
}

function makeTask(id: string, overrides: Partial<Task> = {}): Task {
  return makeBaseTask({
    id,
    content: id,
    milestoneId: "milestone-1",
    scheduled: {date: TODAY, time: "09:00", timezone: "UTC"},
    ...overrides,
  })
}

describe("useTagsDock — all-projects mode", () => {
  let scope: EffectScope | null = null

  afterEach(() => {
    scope?.stop()
    scope = null
  })

  it("clears the filter by name after the chip changes its id", async () => {
    mockBridgeIPC()
    setActivePinia(createPinia())

    const settingsStore = useSettingsStore()
    await flushPromises()
    settingsStore.updateSettings({branch: {activeId: "main", isAllProjects: true, selectedIds: ["main"]}})

    const tasks = useTasksStore()
    tasks.activeDay = TODAY
    tasks.tasks = [
      makeTask("A", {orderIndex: 1000, tags: [makeTag("t-main", "work", "main")]}),
      makeTask("B", {branchId: "leki", orderIndex: 2000, tags: [makeTag("t-leki", "work", "leki")]}),
      makeTask("C", {orderIndex: 3000, tags: []}),
    ]

    scope = effectScope()
    const dock = scope.run(() => useTagsDock())!
    const columns = scope.run(() => useTaskColumns())!
    const filter = useFilterStore()

    expect(dock.filteredTags.value.map((tag) => tag.id)).toEqual(["t-main"])

    dock.onSelectTag(dock.filteredTags.value[0].id)
    await nextTick()
    expect(dock.selectedChipIds.value.has("t-main")).toBe(true)

    tasks.tasks = tasks.tasks.map((task) => (task.id === "B" ? {...task, orderIndex: 500} : task))
    await nextTick()

    expect(dock.filteredTags.value[0].id).toBe("t-leki")
    expect(dock.selectedChipIds.value.has("t-leki")).toBe(true)

    dock.onSelectTag(dock.filteredTags.value[0].id)
    await nextTick()

    expect(filter.activeTagIds.size).toBe(0)
    expect(dock.selectedChipIds.value.has("t-leki")).toBe(false)
    expect(
      Object.values(columns.tasksByStatus.value)
        .flat()
        .map((task) => task.id)
        .sort(),
    ).toEqual(["A", "B", "C"])
  })

  it("prunes stale active tags when their tag disappears from the visible set", async () => {
    mockBridgeIPC()
    setActivePinia(createPinia())

    const settingsStore = useSettingsStore()
    await flushPromises()
    settingsStore.updateSettings({branch: {activeId: "main", isAllProjects: false, selectedIds: ["main"]}})

    const tasks = useTasksStore()
    tasks.activeDay = TODAY
    tasks.tasks = [makeTask("A", {tags: [makeTag("t1", "alpha")]}), makeTask("B", {tags: [makeTag("t2", "beta")]})]

    scope = effectScope()
    const dock = scope.run(() => useTagsDock())!
    const filter = useFilterStore()

    dock.onSelectTag("t1")
    await nextTick()
    expect([...filter.activeTagIds]).toEqual(["t1"])

    tasks.tasks = [makeTask("B", {tags: [makeTag("t2", "beta")]})]
    await nextTick()
    expect(filter.activeTagIds.size).toBe(0)
  })

  it("clears active tags when the active day or milestone filter changes", async () => {
    mockBridgeIPC()
    setActivePinia(createPinia())

    const settingsStore = useSettingsStore()
    await flushPromises()
    settingsStore.updateSettings({branch: {activeId: "main", isAllProjects: false, selectedIds: ["main"]}})

    const tasks = useTasksStore()
    tasks.activeDay = TODAY
    tasks.tasks = [makeTask("A", {tags: [makeTag("t1", "alpha")]})]

    scope = effectScope()
    const dock = scope.run(() => useTagsDock())!
    const filter = useFilterStore()

    dock.onSelectTag("t1")
    await nextTick()
    expect([...filter.activeTagIds]).toEqual(["t1"])

    tasks.activeDay = "2099-12-31"
    await nextTick()
    expect(filter.activeTagIds.size).toBe(0)
  })
})

describe.each<BoardMode>(["normal", "agents"])("useTagsDock day queue in %s", (boardMode) => {
  it.each([false, true])("keeps an undated Ready task's chip and selected filter across preparation, all projects: %s", async (allProjects) => {
    mockBridgeIPC()
    setActivePinia(createPinia())

    const settings = useSettingsStore()
    await flushPromises()
    settings.updateSettings({
      branch: {activeId: "main", isAllProjects: allProjects, selectedIds: ["main"]},
      appearance: makeAppearance(boardMode),
    })

    const tasks = useTasksStore()
    tasks.activeDay = TODAY
    const otherDay = "2099-12-31"
    tasks.tasks = [
      makeTask("queue", {status: "backlog", scheduled: null, tags: [makeTag("Only queue")]}),
      makeTask("today", {tags: [makeTag("Today")]}),
      makeTask("tomorrow", {status: "ready_for_agent", scheduled: {date: otherDay, time: "09:00:00", timezone: "UTC"}, tags: [makeTag("Other day")]}),
      makeTask("other-project", {
        branchId: "other",
        status: "ready_for_agent",
        scheduled: null,
        tags: [makeTag("Other project", "Other project", "other")],
      }),
    ]

    const scope = effectScope()
    try {
      const dock = scope.run(() => useTagsDock())!
      const columns = scope.run(() => useTaskColumns())!

      const queueTag = dock.filteredTags.value.find((tag) => tag.name === "Only queue")
      expect(queueTag).toBeDefined()

      dock.onSelectTag(queueTag!.id)
      await nextTick()

      tasks.tasks = tasks.tasks.map((task) => (task.id === "queue" ? {...task, status: "ready_for_agent"} : task))
      await nextTick()

      const names = dock.filteredTags.value.map((tag) => tag.name).sort()
      expect(names).toEqual(allProjects ? ["Only queue", "Other project", "Today"] : ["Only queue", "Today"])
      expect([...useFilterStore().activeTagIds]).toEqual(["Only queue"])
      expect(dock.selectedChipIds.value.has("Only queue")).toBe(true)

      const shown = Object.values(columns.tasksByStatus.value)
        .flat()
        .map((task) => task.id)
      expect(shown).toEqual(["queue"])
    } finally {
      scope.stop()
    }
  })
})
