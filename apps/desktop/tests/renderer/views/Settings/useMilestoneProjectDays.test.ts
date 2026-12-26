import {ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it} from "vitest"

import {useSettingsStore} from "@/stores/settings"
import {useTasksStore} from "@/stores/tasks"
import {useMilestoneProjectDays} from "@/ui/views/Settings/{fragments}/ProjectsSettings/{fragments}/MilestonesForm/{fragments}/MilestoneRow/composables/useMilestoneProjectDays"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

import type {Settings, Tag} from "@daily/protocol"

function makeScheduled(date: string) {
  return {date, time: "09:00", timezone: "UTC"}
}

function makeTag(overrides: Partial<Tag> = {}): Tag {
  return {
    id: "tag-1",
    branchId: "leki",
    name: "Release",
    color: "#ff0000",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    deletedAt: null,
    ...overrides,
  }
}

describe("useMilestoneProjectDays", () => {
  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  it("marks only the scheduled days of the milestone's own project even when all projects is enabled", () => {
    const settingsStore = useSettingsStore()
    settingsStore.settings = {branch: {activeId: "main", isAllProjects: true, selectedIds: ["main"]}} as Settings
    const tag = makeTag()
    useTasksStore().tasks = [
      makeTask({id: "a", branchId: "main", status: "done", scheduled: makeScheduled("2026-10-01")}),
      makeTask({id: "b", branchId: "leki", status: "todo", scheduled: makeScheduled("2026-10-02"), tags: [tag]}),
      makeTask({id: "c", branchId: "leki", status: "backlog", scheduled: null}),
    ]

    const projectDays = useMilestoneProjectDays("leki")

    expect(projectDays.value).toHaveLength(1)
    expect(projectDays.value[0].date).toBe("2026-10-02")
    expect(projectDays.value[0].tasks.map((task) => task.id)).toEqual(["b"])
    expect(projectDays.value[0].tags.map((item) => item.id)).toEqual(["tag-1"])
  })

  it("updates reactively when the target project changes", () => {
    useTasksStore().tasks = [
      makeTask({id: "a", branchId: "main", scheduled: makeScheduled("2026-10-01")}),
      makeTask({id: "b", branchId: "leki", scheduled: makeScheduled("2026-10-02")}),
    ]
    const branchId = ref("leki")
    const projectDays = useMilestoneProjectDays(branchId)

    expect(projectDays.value.map((day) => day.date)).toEqual(["2026-10-02"])

    branchId.value = "main"
    expect(projectDays.value.map((day) => day.date)).toEqual(["2026-10-01"])
  })
})
