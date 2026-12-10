import {effectScope, watch} from "vue"
import {createPinia, disposePinia, setActivePinia} from "pinia"
import {expect, it} from "vitest"

import {useMilestonesStore} from "@/stores/milestones"
import {useTagsStore} from "@/stores/tags"
import {useTasksStore} from "@/stores/tasks"
import {useSearchFilters} from "@/ui/overlays/SearchModal/composables/useSearchFilters"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Milestone, Tag} from "@daily/protocol"

it("keeps a selected name until its last live tag is removed", () => {
  mockBridgeIPC()
  const pinia = createPinia()
  setActivePinia(pinia)
  const scope = effectScope()
  try {
    const store = useTagsStore()
    const first = makeTag("a-work", "a", "work")
    const last = makeTag("b-work", "b", "work")
    store.tags = [first, last]
    const controls = scope.run(useSearchFilters)!
    controls.toggleTag("work")
    controls.toggleStatus("done")

    store.tags = [last]
    expect(controls.selection.value.tagNames).toEqual(["work"])
    expect(controls.filters.value?.tagIds).toEqual([last.id])

    store.tags = [{...last, deletedAt: "2026-12-11T00:00:00Z"}]
    expect(controls.selection.value.tagNames).toEqual([])
    expect(controls.filters.value).toMatchObject({tagIds: [], statuses: ["done"]})
  } finally {
    scope.stop()
    disposePinia(pinia)
  }
})

it("prunes only out-of-scope selections in the same change that narrows the projects", () => {
  mockBridgeIPC()
  const pinia = createPinia()
  setActivePinia(pinia)
  try {
    useTagsStore().tags = [makeTag("a-shared", "a", "shared"), makeTag("b-shared", "b", "shared"), makeTag("b-only", "b", "only")]
    useMilestonesStore().milestones = [makeMilestone("a"), makeMilestone("b")]
    useTasksStore().tasks = [
      makeTask({id: "task-a", branchId: "a", milestoneId: "a", status: "done"}),
      makeTask({id: "task-b", branchId: "b", milestoneId: "b"}),
    ]

    const controls = useSearchFilters()
    expect(controls.filters.value).toBeNull()
    expect(controls.milestones.value.find(({id}) => id === "a")?.progress).toEqual({resolved: 1, total: 1})
    expect(controls.days.value[0].tasks.map(({id}) => id)).toEqual(["task-a", "task-b"])
    controls.toggleProject("a")
    controls.toggleProject("b")
    controls.toggleTag("shared")
    controls.toggleTag("only")
    controls.toggleMilestone("a")
    controls.toggleMilestone("b")
    expect(controls.tags.value.map(({name}) => name).sort()).toEqual(["only", "shared"])
    expect(controls.filters.value?.tagIds).toEqual(["a-shared", "b-shared", "b-only"])

    const updates: (typeof controls.filters.value)[] = []
    const stop = watch(controls.filters, (value) => updates.push(value), {flush: "sync"})
    try {
      controls.toggleProject("b")
      expect(updates).toEqual([{projectIds: ["a"], milestoneIds: ["a"], tagIds: ["a-shared"], statuses: [], plannedDate: {kind: "any"}}])
      expect(controls.selection.value.tagNames).toEqual(["shared"])
      expect(controls.days.value[0].tasks.map(({id}) => id)).toEqual(["task-a"])
    } finally {
      stop()
    }
  } finally {
    disposePinia(pinia)
  }
})

function makeTag(id: string, branchId: string, name: string): Tag {
  return {id, branchId, name, color: "red", createdAt: "", updatedAt: "", deletedAt: null}
}

function makeMilestone(branchId: string): Milestone {
  return {id: branchId, branchId, name: branchId, description: "", targetDate: null, orderIndex: 0, createdAt: "", updatedAt: "", deletedAt: null}
}
