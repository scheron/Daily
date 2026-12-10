import {effectScope} from "vue"
import {expect, it, vi} from "vitest"

import {useSearch} from "@/ui/overlays/SearchModal/composables/useSearch"
import {mockBridgeIPC} from "../../helpers/bridgeIPC"
import {makeTask} from "../../helpers/taskFixtures"

import type {TaskSearchPage, TaskSearchRequest, TaskSearchResult} from "@daily/protocol"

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
