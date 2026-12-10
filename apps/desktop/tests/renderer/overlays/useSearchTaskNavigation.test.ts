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
  mockBridgeIPC()
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    const switchProject = vi.spyOn(useBranchesStore(), "setActiveBranch").mockResolvedValue(true)
    const openTask = vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const {prepareNavigation} = useSearchTaskNavigation()
    const task = makeTask({branchId: "other", scheduled: null})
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
  mockBridgeIPC()
  const pinia = createPinia()
  setActivePinia(pinia)

  try {
    useSettingsStore().settings = {branch: {activeId: "b", isAllProjects: false, selectedIds: ["a", "b"]}} as SettingsView
    const switchProject = vi.spyOn(useBranchesStore(), "setActiveBranch").mockResolvedValue(true)
    vi.spyOn(useTaskEditorStore(), "open").mockResolvedValue()
    const {prepareNavigation} = useSearchTaskNavigation()

    await prepareNavigation({task: makeTask({branchId: "a", scheduled: null}), branch: null, score: 0})
    expect(switchProject).not.toHaveBeenCalled()
  } finally {
    disposePinia(pinia)
  }
})

it("makes the result's project active without collapsing the Day set when the board is on the Milestone frame", async () => {
  mockBridgeIPC()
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
    await prepareNavigation({task: makeTask({branchId: "a", scheduled: null}), branch: null, score: 0})

    expect(switchProject).not.toHaveBeenCalled()
    expect(settingsStore.settings?.branch).toEqual({activeId: "a", isAllProjects: false, selectedIds: ["b", "a"]})
  } finally {
    disposePinia(pinia)
  }
})

it("reveals a dated result on the Day frame without an excluding board tag", async () => {
  mockBridgeIPC()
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

    const task = makeTask()
    await expect(useSearchTaskNavigation().prepareNavigation({task, branch: null, score: 0})).resolves.toBe("board")

    expect(uiStore.frame).toBe("day")
    expect(uiStore.calendarDockTab).toBe("days")
    expect(tasksStore.activeDay).toBe(task.scheduled?.date)
    expect(filterStore.activeTagIds.size).toBe(0)
  } finally {
    disposePinia(pinia)
  }
})
