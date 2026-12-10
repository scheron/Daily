import {createPinia, disposePinia, setActivePinia} from "pinia"
import {expect, it, vi} from "vitest"

import {useBranchesStore} from "@/stores/branches"
import {useFilterStore} from "@/stores/filter"
import {useSettingsStore} from "@/stores/settings"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useUiStore} from "@/stores/ui"
import {useSearchTaskNavigation} from "@/ui/overlays/SearchModal/composables/useSearchTaskNavigation"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {SettingsView} from "@daily/protocol"

const confirm = vi.hoisted(() => vi.fn())

vi.mock("@/ui/overlays/ConfirmUnsavedModal", () => ({
  useConfirmUnsavedModal: () => ({open: confirm}),
}))

it("confirms an unscheduled result before switching projects and opening it", async () => {
  const task = makeTask({branchId: "other", scheduled: null})
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue(task)})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    const switchProject = vi.spyOn(useBranchesStore(), "setActiveBranch").mockResolvedValue(true)
    const openTask = vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const {prepareNavigation} = useSearchTaskNavigation()
    const result = {task, branch: null, score: 0}

    confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    await expect(prepareNavigation(result)).resolves.toBeNull()
    expect(switchProject).not.toHaveBeenCalled()
    expect(openTask).not.toHaveBeenCalled()

    await expect(prepareNavigation(result)).resolves.toBe("editor")
    expect(switchProject).toHaveBeenCalledWith(task.branchId)
    expect(openTask).toHaveBeenCalledWith(task.id)
    expect(switchProject).toHaveBeenCalledBefore(openTask)
  } finally {
    disposePinia(pinia)
  }
})

it("keeps the project set when the result's project is in it", async () => {
  const task = makeTask({branchId: "a", scheduled: null})
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue(task)})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    const settingsStore = useSettingsStore()
    await settingsStore.revalidate()
    settingsStore.settings = {branch: {activeId: "b", isAllProjects: false, selectedIds: ["a", "b"]}} as SettingsView
    const switchProject = vi.spyOn(useBranchesStore(), "setActiveBranch").mockResolvedValue(true)
    vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const {prepareNavigation} = useSearchTaskNavigation()

    confirm.mockResolvedValueOnce(true)
    await prepareNavigation({task, branch: null, score: 0})
    expect(switchProject).not.toHaveBeenCalled()
  } finally {
    disposePinia(pinia)
  }
})

it("makes the result's project active without collapsing the Day set when the board is on the Milestone frame", async () => {
  const task = makeTask({branchId: "a", scheduled: null})
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue(task)})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    const settingsStore = useSettingsStore()
    await new Promise((resolve) => setTimeout(resolve, 0))
    settingsStore.settings = {branch: {activeId: "b", isAllProjects: false, selectedIds: ["a", "b"]}} as SettingsView
    useUiStore().setFrame("milestone")
    const switchProject = vi.spyOn(useBranchesStore(), "setActiveBranch").mockResolvedValue(true)
    vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const {prepareNavigation} = useSearchTaskNavigation()

    confirm.mockResolvedValueOnce(true)
    await prepareNavigation({task, branch: null, score: 0})

    expect(switchProject).not.toHaveBeenCalled()
    expect(settingsStore.settings?.branch).toEqual({activeId: "a", isAllProjects: false, selectedIds: ["b", "a"]})
  } finally {
    disposePinia(pinia)
  }
})

it("reveals a dated result on the Day frame without an excluding board tag", async () => {
  const task = makeTask()
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue(task)})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    const settingsStore = useSettingsStore()
    await settingsStore.revalidate()
    const uiStore = useUiStore()
    const filterStore = useFilterStore()
    const tasksStore = useTasksStore()
    uiStore.setFrame("milestone")
    uiStore.setCalendarDockTab("milestones")
    filterStore.setActiveTags("different-tag")

    await expect(useSearchTaskNavigation().prepareNavigation({task, branch: null, score: 0})).resolves.toBe("board")

    expect(uiStore.frame).toBe("day")
    expect(uiStore.calendarDockTab).toBe("days")
    expect(tasksStore.activeDay).toBe(task.scheduled?.date)
    expect(filterStore.activeTagIds.size).toBe(0)
  } finally {
    disposePinia(pinia)
  }
})

it("opens the current planned day when the search result has an old date", async () => {
  const stale = makeTask({scheduled: {date: "2026-12-16", time: "", timezone: "UTC"}})
  const current = {...stale, scheduled: {...stale.scheduled!, date: "2026-12-17"}}
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue(current)})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    await useSettingsStore().revalidate()
    await expect(useSearchTaskNavigation().prepareNavigation({task: stale, branch: null, score: 0})).resolves.toBe("board")
    expect(useTasksStore().activeDay).toBe("2026-12-17")
  } finally {
    disposePinia(pinia)
  }
})

it("does not navigate when a result's task has since been deleted", async () => {
  const task = makeTask()
  mockBridgeIPC({"tasks:get-one": vi.fn().mockResolvedValue({...task, deletedAt: "2026-12-17T00:00:00Z"})})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    await useSettingsStore().revalidate()
    useUiStore().setFrame("milestone")
    await expect(useSearchTaskNavigation().prepareNavigation({task, branch: null, score: 0})).resolves.toBeNull()
    expect(useUiStore().frame).toBe("milestone")
  } finally {
    disposePinia(pinia)
  }
})

it.each([
  {change: "scheduled", destination: "board", date: "2026-12-17"},
  {change: "deleted", destination: null, date: null},
])("uses the current task after confirmation if it was $change while the prompt was open", async ({destination, date}) => {
  const task = makeTask({scheduled: null})
  const current = date ? {...task, scheduled: {date, time: "", timezone: "UTC"}} : {...task, deletedAt: "2026-12-17T00:00:00Z"}
  const getTask = vi.fn().mockResolvedValueOnce(task).mockResolvedValue(current)
  mockBridgeIPC({"tasks:get-one": getTask})
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    await useSettingsStore().revalidate()
    const editor = vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const uiStore = useUiStore()
    uiStore.setFrame("milestone")
    const decision = Promise.withResolvers<boolean>()
    confirm.mockClear().mockReturnValueOnce(decision.promise)

    const navigation = useSearchTaskNavigation().prepareNavigation({task, branch: null, score: 0})
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
    decision.resolve(true)

    await expect(navigation).resolves.toBe(destination)
    expect(editor).not.toHaveBeenCalled()
    if (date) expect(useTasksStore().activeDay).toBe(date)
    expect(uiStore.frame).toBe(date ? "day" : "milestone")
  } finally {
    disposePinia(pinia)
  }
})
