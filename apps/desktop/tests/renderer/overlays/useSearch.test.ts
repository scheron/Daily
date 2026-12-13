import {effectScope, shallowRef} from "vue"
import {createPinia, disposePinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, expect, it, vi} from "vitest"

import {useTasksStore} from "@/stores/tasks"
import {useSearch} from "@/ui/overlays/SearchModal/composables/useSearch"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {SearchFilters} from "@/ui/overlays/SearchModal/types"
import type {Changeset} from "@daily/core"
import type {TaskSearchPage, TaskSearchRequest, TaskSearchResult} from "@daily/protocol"

let pinia: ReturnType<typeof createPinia>

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

afterEach(() => disposePinia(pinia))

it.each(["refresh", "page"])("finishes one Load more action when the unchanged %s resolves first", async (firstResponse) => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const results = Array.from({length: 61}, (_, index) => ({
      task: makeTask({id: `task-${index}`, branchId: "a"}),
      branch: null,
      score: 0,
    }))
    const refresh = Promise.withResolvers<TaskSearchPage>()
    const lastPage = Promise.withResolvers<TaskSearchPage>()
    const subscribe = vi.fn<(callback: (changeset: Changeset) => void) => void>()
    const firstPage = {items: results.slice(0, 30), total: 61, revision: "unchanged"}
    const request = vi.fn(
      async ({offset = 0, limit = 30}: TaskSearchRequest): Promise<TaskSearchPage> => ({
        ...firstPage,
        items: results.slice(offset, offset + limit),
      }),
    )
    mockBridgeIPC({"search:page": request, "storage:on-changed": subscribe})
    useTasksStore().tasks = [makeTask({id: "outside", branchId: "b"})]
    const search = scope.run(() => useSearch({projectIds: ["a"]}))!
    const [[broadcast]] = subscribe.mock.calls
    await vi.advanceTimersByTimeAsync(0)
    search.loadMore()
    await vi.advanceTimersByTimeAsync(0)
    const loaded = results.slice(0, 60)
    expect(search.items.value).toEqual(loaded)

    request.mockImplementationOnce(() => lastPage.promise).mockImplementationOnce(() => refresh.promise)
    search.loadMore()
    broadcast({tasks: {removed: ["outside"]}})
    expect(search.isSearching.value).toBe(true)
    expect(search.items.value).toEqual(loaded)
    expect(search.total.value).toBe(61)

    const last = {...firstPage, items: results.slice(60)}
    if (firstResponse === "refresh") refresh.resolve(firstPage)
    else lastPage.resolve(last)
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual(firstResponse === "refresh" ? loaded : results)
    expect(search.isSearching.value).toBe(true)

    if (firstResponse === "refresh") lastPage.resolve(last)
    else refresh.resolve(firstPage)
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual(results)
    expect(search.isSearching.value).toBe(false)
    expect(request.mock.calls.slice(2).map(([{offset}]) => offset)).toEqual([60, 0])
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("refreshes Done results on a committed task change and ignores the old page", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    let storedTask = makeTask({status: "done"})
    const first = {task: storedTask, branch: null, score: 0}
    const oldPage = Promise.withResolvers<TaskSearchPage>()
    const subscribe = vi.fn<(callback: (changeset: Changeset) => void) => void>()
    const request = vi.fn(async ({offset}: TaskSearchRequest) => {
      if (offset) return oldPage.promise
      if (storedTask.status === "done") return {items: [first], total: 2, revision: "before"}
      return {items: [], total: 0, revision: "after"}
    })
    mockBridgeIPC({"search:page": request, "storage:on-changed": subscribe})
    const tasksStore = useTasksStore()
    tasksStore.tasks = [storedTask]
    const search = scope.run(() => useSearch({statuses: ["done"]}))!
    const [[broadcast]] = subscribe.mock.calls
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([first])
    expect(search.total.value).toBe(2)

    search.loadMore()
    tasksStore.tasks = [{...storedTask, status: "todo"}]
    broadcast({subtasks: {removed: ["subtask"]}})
    await vi.advanceTimersByTimeAsync(0)
    expect(search.total.value).toBe(2)
    expect(request).toHaveBeenCalledTimes(2)

    storedTask = {...storedTask, status: "todo"}
    broadcast({tasks: {upserted: [storedTask]}})
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([])
    expect(search.total.value).toBe(0)
    expect(request).toHaveBeenLastCalledWith(expect.objectContaining({statuses: ["done"], offset: 0}))

    oldPage.resolve({items: [first], total: 2, revision: "before"})
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([])
    expect(search.total.value).toBe(0)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("replaces an obsolete page when a new task moves the offset", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const first = {task: makeTask({id: "first"}), branch: null, score: 0}
    const last = {task: makeTask({id: "last"}), branch: null, score: 0}
    const inserted = {task: makeTask({id: "inserted"}), branch: null, score: 0}
    mockBridgeIPC({
      async "search:page"(request: TaskSearchRequest) {
        if (!request.offset) return {items: [first], total: 2, revision: "old"}
        if (request.revision === "old") return {items: [inserted], total: 3, revision: "new"}
        return {items: [first, last], total: 3, revision: "new"}
      },
    })
    const search = scope.run(() => useSearch({statuses: ["done"]}))!
    await vi.advanceTimersByTimeAsync(0)

    search.loadMore()
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([inserted])
    expect(search.total.value).toBe(3)

    search.loadMore()
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([inserted, first, last])
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("ignores a response as soon as the query is cleared", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const items: TaskSearchResult[] = [{task: makeTask(), branch: null, score: 0}]
    const page = Promise.withResolvers<TaskSearchPage>()
    const request = vi.fn(() => page.promise)
    mockBridgeIPC({"search:page": request})
    const search = scope.run(() => useSearch(null))!

    search.query.value = "task"
    await vi.advanceTimersByTimeAsync(300)
    expect(request.mock.calls.length).toBe(1)

    search.query.value = ""
    page.resolve({items, total: 1, revision: "filtered"})
    await vi.advanceTimersByTimeAsync(0)

    expect(search.items.value).toEqual([])
    expect(search.isSearching.value).toBe(false)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("retains a filter when the query is cleared and ignores results from the pending text search", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const first = {task: makeTask({id: "first"}), branch: null, score: 0}
    const last = {task: makeTask({id: "last"}), branch: null, score: 0}
    const stale = Promise.withResolvers<TaskSearchPage>()
    mockBridgeIPC({
      async "search:page"(request: TaskSearchRequest) {
        if (request.query === "pending") return stale.promise
        if (request.offset) return {items: [last], total: 2, revision: "filtered"}
        return {items: [first], total: 2, revision: "filtered"}
      },
    })
    const search = scope.run(() => useSearch({statuses: ["in_progress"]}))!

    search.query.value = "pending"
    await vi.advanceTimersByTimeAsync(300)
    search.query.value = ""
    stale.resolve({items: [], total: 0, revision: "stale"})
    await vi.advanceTimersByTimeAsync(0)

    expect(search.items.value).toEqual([first])
    expect(search.total.value).toBe(2)

    search.loadMore()
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([first, last])
    expect(search.total.value).toBe(2)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("ignores a reply during the next query's debounce", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const pending = Promise.withResolvers<TaskSearchPage>()
    const old = {task: makeTask({id: "old"}), branch: null, score: 0}
    const current = {task: makeTask({id: "current"}), branch: null, score: 0}
    mockBridgeIPC({
      async "search:page"({query}: TaskSearchRequest) {
        return query === "old" ? pending.promise : {items: [current], total: 1, revision: "current"}
      },
    })
    const search = scope.run(() => useSearch(null))!

    search.query.value = "old"
    await vi.advanceTimersByTimeAsync(300)
    search.query.value = "current"
    pending.resolve({items: [old], total: 1, revision: "old"})
    await vi.advanceTimersByTimeAsync(100)

    expect(search.items.value).toEqual([])
    expect(search.total.value).toBe(0)
    expect(search.isSearching.value).toBe(true)

    await vi.advanceTimersByTimeAsync(200)
    expect(search.items.value).toEqual([current])
    expect(search.isSearching.value).toBe(false)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("ignores a pending ID reply when the query becomes whitespace with a project selected [task-search#id-mode]", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const match = {task: makeTask({id: "DT-match", branchId: "a"}), branch: null, score: 0}
    const pending = Promise.withResolvers<TaskSearchPage>()
    const request = vi.fn(async ({mode, query}: TaskSearchRequest) => {
      if (mode === "id" && query === match.task.id) return pending.promise
      return {items: [match], total: 1, revision: "project"}
    })
    mockBridgeIPC({"search:page": request})
    const search = scope.run(() => useSearch({projectIds: ["a"]}))!

    search.byId.value = true
    search.query.value = match.task.id
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenLastCalledWith({query: match.task.id, projectIds: ["a"], mode: "id", offset: 0, limit: 30})
    expect(search.isSearching.value).toBe(true)

    request.mockClear()
    search.query.value = "  "
    pending.resolve({items: [match], total: 1, revision: "match"})
    await vi.advanceTimersByTimeAsync(300)
    expect(search.hasCriteria.value).toBe(false)
    expect(search.items.value).toEqual([])
    expect(search.total.value).toBe(0)
    expect(search.isSearching.value).toBe(false)
    expect(request).not.toHaveBeenCalled()
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("starts ID lookup at the first page and discards pending text work on a mode switch [task-search#id-mode]", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const mention = {task: makeTask({id: "mention", branchId: "a"}), branch: null, score: 1}
    const match = {task: makeTask({id: "DT-match", branchId: "a"}), branch: null, score: 0}
    const pendingPage = Promise.withResolvers<TaskSearchPage>()
    const request = vi.fn(async ({mode, offset}: TaskSearchRequest) => {
      if (offset) return pendingPage.promise
      if (mode === "id") return {items: [match], total: 1, revision: "id"}
      return {items: [mention], total: 2, revision: "text"}
    })
    mockBridgeIPC({"search:page": request})
    const search = scope.run(() => useSearch({projectIds: ["a"]}))!

    search.query.value = match.task.id
    await vi.advanceTimersByTimeAsync(300)
    expect(search.items.value).toEqual([mention])
    search.loadMore()
    expect(request).toHaveBeenLastCalledWith({query: match.task.id, projectIds: ["a"], offset: 1, limit: 30, revision: "text"})

    search.byId.value = true
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenLastCalledWith({query: match.task.id, projectIds: ["a"], mode: "id", offset: 0, limit: 30})
    expect(search.items.value).toEqual([match])

    pendingPage.resolve({items: [mention], total: 2, revision: "text"})
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([match])
    expect(search.total.value).toBe(1)

    search.byId.value = false
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([mention])

    request.mockClear()
    search.query.value = "DT-other"
    await vi.advanceTimersByTimeAsync(100)
    expect(request).not.toHaveBeenCalled()

    search.query.value = match.task.id
    search.byId.value = true
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenLastCalledWith({query: match.task.id, projectIds: ["a"], mode: "id", offset: 0, limit: 30})
    expect(search.items.value).toEqual([match])

    await vi.advanceTimersByTimeAsync(300)
    expect(request).toHaveBeenCalledTimes(1)
    expect(search.items.value).toEqual([match])
    expect(search.total.value).toBe(1)
    expect(search.isSearching.value).toBe(false)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("applies a filter edit immediately and cancels the pending text timer", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const filters = shallowRef<SearchFilters | null>(null)
    const filtered = {task: makeTask({status: "done"}), branch: null, score: 0}
    const request = vi.fn(async ({statuses}: TaskSearchRequest) => ({
      items: statuses?.includes("done") ? [filtered] : [],
      total: 1,
      revision: "current",
    }))
    mockBridgeIPC({"search:page": request})
    const search = scope.run(() => useSearch(filters))!

    search.query.value = "task"
    await vi.advanceTimersByTimeAsync(100)
    filters.value = {statuses: ["done"]}
    await vi.advanceTimersByTimeAsync(0)
    expect(search.items.value).toEqual([filtered])

    await vi.advanceTimersByTimeAsync(300)
    expect(request).toHaveBeenCalledTimes(1)
    expect(search.items.value).toEqual([filtered])
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})

it("ignores a response after the search scope is disposed", async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  try {
    const pending = Promise.withResolvers<TaskSearchPage>()
    mockBridgeIPC({"search:page": () => pending.promise})
    const search = scope.run(() => useSearch({statuses: ["done"]}))!
    scope.stop()

    pending.resolve({items: [{task: makeTask({status: "done"}), branch: null, score: 0}], total: 1, revision: "late"})
    await vi.advanceTimersByTimeAsync(0)

    expect(search.items.value).toEqual([])
    expect(search.total.value).toBe(0)
  } finally {
    scope.stop()
    vi.useRealTimers()
  }
})
