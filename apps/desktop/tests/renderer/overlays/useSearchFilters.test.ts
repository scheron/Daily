import {effectScope, nextTick, watch} from "vue"
import {createPinia, disposePinia, setActivePinia} from "pinia"
import {expect, it, vi} from "vitest"

import {useBranchesStore} from "@/stores/branches"
import {useMilestonesStore} from "@/stores/milestones"
import {useStorageChangesStore} from "@/stores/storage-changes"
import {useTagsStore} from "@/stores/tags"
import {useTasksStore} from "@/stores/tasks"
import {useSearch} from "@/ui/overlays/SearchModal/composables/useSearch"
import {useSearchFilters} from "@/ui/overlays/SearchModal/composables/useSearchFilters"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {Changeset} from "@daily/core"
import type {Branch, Milestone, Tag, TaskSearchRequest} from "@daily/protocol"

it("keeps all 60 results for #zebra and #école when an unrelated tag update reorders the store", async () => {
  vi.useFakeTimers()
  const results = Array.from({length: 60}, (_, index) => ({task: makeTask({id: `task-${index}`}), branch: null, score: 0}))
  const subscribe = vi.fn<(callback: (changeset: Changeset) => void) => void>()
  const request = vi.fn(async ({offset = 0, limit = 30, tagIds}: TaskSearchRequest) => ({
    items: tagIds?.includes("zebra") && tagIds.includes("ecole") ? results.slice(offset, offset + limit) : [],
    total: results.length,
    revision: "unchanged",
  }))
  mockBridgeIPC({"search:page": request, "storage:on-changed": subscribe})
  const pinia = createPinia()
  setActivePinia(pinia)
  const scope = effectScope()
  try {
    const store = useTagsStore()
    store.tags = [makeTag("zebra", "a", "zebra"), makeTag("ecole", "a", "école")]
    const controls = scope.run(useSearchFilters)!
    const search = scope.run(() => useSearch(controls.filters))!
    controls.toggleTag("zebra")
    controls.toggleTag("école")
    await vi.advanceTimersByTimeAsync(0)
    search.loadMore()
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual(results)

    const [[broadcast]] = subscribe.mock.calls
    broadcast({tags: {upserted: [makeTag("unrelated", "a", "unrelated")]}})
    await vi.advanceTimersByTimeAsync(0)
    expect(store.tags.map(({id}) => id)).toEqual(["ecole", "unrelated", "zebra"])
    expect(search.items.value).toEqual(results)
  } finally {
    scope.stop()
    disposePinia(pinia)
    vi.useRealTimers()
  }
})

it.each(["project", "milestone"])("clears a deleted %s from the request without resetting the other filters", async (kind) => {
  mockBridgeIPC()
  const pinia = createPinia()
  setActivePinia(pinia)
  const scope = effectScope()
  try {
    const branchesStore = useBranchesStore()
    const milestonesStore = useMilestonesStore()
    const project = makeProject("a")
    const milestone = makeMilestone("a")
    branchesStore.branches = [project]
    milestonesStore.milestones = [milestone]
    const controls = scope.run(useSearchFilters)!
    controls.toggleProject(project.id)
    controls.toggleMilestone(milestone.id)
    controls.toggleStatus("done")

    const deletedAt = "2026-12-11T00:00:00Z"
    if (kind === "project") branchesStore.branches = [{...project, deletedAt}]
    else milestonesStore.milestones = [{...milestone, deletedAt}]
    await nextTick()

    expect(controls.filters.value).toMatchObject({statuses: ["done"], [kind === "project" ? "projectIds" : "milestoneIds"]: []})
  } finally {
    scope.stop()
    disposePinia(pinia)
  }
})

it("keeps a selected name until its last live tag is removed", async () => {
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
    await nextTick()
    expect(controls.selection.value.tagNames).toEqual(["work"])
    expect(controls.filters.value?.tagIds).toEqual([last.id])

    store.tags = [{...last, deletedAt: "2026-12-11T00:00:00Z"}]
    await nextTick()
    expect(controls.selection.value.tagNames).toEqual([])
    expect(controls.filters.value).toMatchObject({tagIds: [], statuses: ["done"]})
  } finally {
    scope.stop()
    disposePinia(pinia)
  }
})

it("keeps a shared tag selected when sync deletes the only selected project", async () => {
  const subscribe = vi.fn<(callback: (changeset: Changeset) => void) => void>()
  mockBridgeIPC({"storage:on-changed": subscribe})
  const pinia = createPinia()
  setActivePinia(pinia)
  const scope = effectScope()
  try {
    useBranchesStore().branches = [makeProject("a"), makeProject("b")]
    useTagsStore().tags = [makeTag("a-shared", "a", "shared"), makeTag("b-shared", "b", "shared"), makeTag("a-only", "a", "only")]
    useStorageChangesStore()
    const controls = scope.run(useSearchFilters)!
    controls.toggleProject("a")
    controls.toggleTag("shared")
    controls.toggleTag("only")
    await nextTick()

    const [[broadcast]] = subscribe.mock.calls
    broadcast({tags: {removed: ["a-shared", "a-only"]}, branches: {removed: ["a"]}})
    await nextTick()

    expect(controls.selection.value.tagNames).toEqual(["shared"])
    expect(controls.filters.value).toMatchObject({projectIds: [], tagIds: ["b-shared"]})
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
    useBranchesStore().branches = [makeProject("a"), makeProject("b")]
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

it("toggles agent status filters and runs search without a query", async () => {
  vi.useFakeTimers()
  const task = makeTask({status: "ready_to_merge", content: "Ready to ship"})
  mockBridgeIPC({
    async "search:page"({statuses}: TaskSearchRequest) {
      const items = statuses?.includes(task.status) ? [{task, branch: null, score: 0}] : []
      return {items, total: items.length, revision: "filtered"}
    },
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  const scope = effectScope()
  try {
    const controls = scope.run(useSearchFilters)!
    const search = scope.run(() => useSearch(controls.filters))!

    controls.toggleStatus("ready_to_merge")
    await vi.advanceTimersByTimeAsync(0)

    expect(controls.filters.value?.statuses).toEqual(["ready_to_merge"])
    expect(search.items.value.map(({task: item}) => item.id)).toEqual([task.id])

    controls.toggleStatus("ready_to_merge")
    expect(controls.filters.value).toBeNull()
  } finally {
    scope.stop()
    disposePinia(pinia)
    vi.useRealTimers()
  }
})

function makeTag(id: string, branchId: string, name: string): Tag {
  return {id, branchId, name, color: "red", createdAt: "", updatedAt: "", deletedAt: null}
}

function makeProject(id: string): Branch {
  return {id, name: id, description: "", createdAt: "", updatedAt: "", deletedAt: null}
}

function makeMilestone(branchId: string): Milestone {
  return {id: branchId, branchId, name: branchId, description: "", targetDate: null, orderIndex: 0, createdAt: "", updatedAt: "", deletedAt: null}
}
