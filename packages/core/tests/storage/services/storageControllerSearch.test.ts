// @ts-nocheck
import {afterEach, describe, expect, it, vi} from "vitest"

import {TaskSearchIndex} from "@core/storage/search/TaskSearchIndex"
import {buildSnapshot} from "@core/utils/sync/snapshot/buildSnapshot"
import {makeControllerHarness as makeHarness, makeTaskInput} from "../../helpers/storageControllerHarness"

vi.mock("../../../src/utils/logger", () => ({
  logger: {
    info: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    storage: vi.fn(),
    lifecycle: vi.fn(),
    CONTEXT: {TASKS: "TASKS", TAGS: "TAGS", BRANCHES: "BRANCHES"},
  },
}))

vi.mock("../../../src/config/env", () => ({ENV: {isDev: false}}))

vi.mock("@daily/protocol", async (importOriginal) => ({...(await importOriginal()), WINDOWS_CONFIG: {main: {width: 800, height: 600}}}))

describe("StorageController — search", () => {
  let db

  afterEach(() => {
    db?.close()
  })

  it("finds_a_backlog_task_by_a_unique_word_in_its_text", async () => {
    const harness = makeHarness()
    db = harness.db
    const {taskModel, controller} = harness

    taskModel.createTask(makeTaskInput({content: "Reticulate the splines", status: "backlog", scheduled: null}))
    await controller.searchService.initializeIndex()

    const results = await controller.searchTasks("splines")

    expect(results.map((r) => r.task.content)).toContain("Reticulate the splines")
  })

  it("finds an exact match within the agent budget among hundreds of long tasks", () => {
    const {db: database, taskModel} = makeHarness()
    db = database
    const query = "weekly planning checklist"
    const match = taskModel.createTask(makeTaskInput({content: query}))
    const content = "z".repeat(20_000)
    const tasks = [match, ...Array.from({length: 399}, () => taskModel.createTask(makeTaskInput({content})))]
    let budget = 150_000_000
    const index = new TaskSearchIndex()
    index.setTasks(tasks, consumeWork)

    const found = index.search(query, {limit: tasks.length, includeMatches: false, consumeWork})
    expect(found.map(({task}) => task.id)).toEqual([match.id])

    function consumeWork(units: number) {
      budget -= units
      if (budget < 0) throw new Error("SEARCH_BUDGET_EXCEEDED")
    }
  })
})

describe("StorageController — filtered task pages", () => {
  let db

  afterEach(() => {
    db?.close()
  })

  it("switches between a task and mentions of its ID with the same project filter [task-search#id-mode]", async () => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const target = taskModel.createTask(makeTaskInput({id: "DT-7gkZxBw4eLt8psuNUpi5b", content: "Fix the printer"}))
    const mention = taskModel.createTask(makeTaskInput({content: `Follow up on ${target.id}`}))
    await controller.searchService.initializeIndex()

    const request = {query: target.id, projectIds: ["main"]}
    const textPage = await controller.searchTaskPage(request)
    expect(textPage.total).toBe(1)
    expect(textPage.items.map(({task}) => task.id)).toEqual([mention.id])

    const idPage = await controller.searchTaskPage({...request, mode: "id"})
    expect(idPage.total).toBe(1)
    expect(idPage.items.map(({task}) => task.id)).toEqual([target.id])
    expect(idPage.items[0].matches).toBeUndefined()
  })

  it("trims a legacy ID and requires its full value with matching case [task-search#id-mode]", async () => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const id = "LegacyTask_42"
    taskModel.createTask(makeTaskInput({id, content: `Reference: ${id}`}))
    await controller.searchService.initializeIndex()

    const page = await controller.searchTaskPage({query: ` \t${id}  `, mode: "id"})
    expect(page.items.map(({task}) => task.id)).toEqual([id])
    expect((await controller.searchTaskPage({query: "legacytask_42", mode: "id"})).total).toBe(0)
    expect((await controller.searchTaskPage({query: "LegacyTask", mode: "id"})).total).toBe(0)
  })

  it("excludes an exact ID match outside the project filter or in the trash [task-search#id-mode]", async () => {
    const {db: database, taskModel, branchModel, controller} = makeHarness()
    db = database
    const project = branchModel.createBranch({name: "Other project"})
    const target = taskModel.createTask(makeTaskInput({content: "Fix the printer"}))
    await controller.searchService.initializeIndex()

    const request = {query: target.id, mode: "id"}
    expect((await controller.searchTaskPage({...request, projectIds: [project.id]})).total).toBe(0)
    expect((await controller.searchTaskPage(request)).items.map(({task}) => task.id)).toEqual([target.id])

    taskModel.deleteTask(target.id)
    expect((await controller.searchTaskPage(request)).total).toBe(0)
  })

  it("returns an empty page for a blank ID even with an active filter [task-search#id-mode]", async () => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const task = taskModel.createTask(makeTaskInput())

    const request = {query: "   ", projectIds: ["main"]}
    expect((await controller.searchTaskPage(request)).items.map(({task}) => task.id)).toEqual([task.id])
    expect(await controller.searchTaskPage({...request, mode: "id"})).toEqual({items: [], total: 0, revision: ""})
  })

  it("finds a Markdown-formatted phrase beyond the first thousand characters", async () => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const content = `${"A long opening paragraph. ".repeat(50)}\n\nRemember **Travel** docs.`
    const task = taskModel.createTask(makeTaskInput({content}))
    await controller.searchService.initializeIndex()

    const page = await controller.searchTaskPage({query: "travel docs"})
    expect(page.total).toBe(1)
    expect(page.items.map((result) => result.task.id)).toEqual([task.id])
  })

  it.each(["icloud", "server"])("finds tasks added and edited by a %s pull after startup", async (provider) => {
    const {db: database, controller} = makeHarness()
    db = database
    const {db: remoteDb, taskModel, controller: remote} = makeHarness()
    try {
      await controller.init()
      const task = taskModel.createTask(makeTaskInput({content: "Reticulate"}))
      const loadSnapshot = async () => buildSnapshot(await remote.localAdapter.loadAllDocs())
      const methods = {loadSnapshot, saveSnapshot: vi.fn()}
      const adapter =
        provider === "server"
          ? {
              ...methods,
              supportsRevisions: true,
              loadSnapshotWithRevision: async () => ({snapshot: await loadSnapshot(), revision: 1}),
              saveSnapshotIfUnchanged: vi.fn(async () => 2),
            }
          : methods
      controller.syncEngine.setRemotes([{id: provider, label: provider, adapter}])

      const request = {projectIds: ["main"], query: "reticulate"}
      await controller.syncEngine.syncOnce("pull")
      expect((await controller.searchTaskPage({...request, query: ""})).total).toBe(1)
      expect((await controller.searchTaskPage(request)).items.map(({task}) => task.id)).toEqual([task.id])

      taskModel.updateTask(task.id, {content: "Replacement"})
      remoteDb.prepare("UPDATE tasks SET updated_at = ? WHERE id = ?").run("2099-01-01T00:00:00.000Z", task.id)
      await controller.syncEngine.syncOnce("pull")
      expect((await controller.searchTaskPage(request)).total).toBe(0)
      expect((await controller.searchTaskPage({...request, query: "replacement"})).total).toBe(1)
    } finally {
      controller.stopSync()
      remoteDb.close()
    }
  })

  it.each(["", "reticulate"])("restarts paging when an insertion changes the order for query %j", async (query) => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const first = taskModel.createTask(makeTaskInput({content: "reticulate", orderIndex: 2}))
    const second = taskModel.createTask(makeTaskInput({content: "Later reticulate", orderIndex: 3}))
    await controller.searchService.initializeIndex()
    const request = {query, projectIds: ["main"], limit: 1}
    const initial = await controller.searchTaskPage(request)
    expect(initial.items.map(({task}) => task.id)).toEqual([first.id])

    const inserted = taskModel.createTask(makeTaskInput({content: "reticulate reticulate", orderIndex: 1}))
    await controller.searchService.updateTaskInIndex(inserted)
    const refreshed = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})
    expect(refreshed.items.map(({task}) => task.id)).toEqual([inserted.id])
    expect(refreshed.total).toBe(3)
    const rest = await controller.searchTaskPage({...request, offset: 1, limit: 2, revision: refreshed.revision})
    expect(rest.items.map(({task}) => task.id)).toEqual([first.id, second.id])
  })

  it("ranks eligible tasks behind the legacy cap and counts matches outside the page", async () => {
    const {db: database, taskModel, branchModel, controller} = makeHarness()
    db = database
    const project = branchModel.createBranch({name: "Other project"})
    for (let index = 0; index < 101; index++) {
      taskModel.createTask(makeTaskInput({branchId: project.id, content: "reticulate reticulate"}))
    }
    const first = taskModel.createTask(makeTaskInput({content: "reticulate"}))
    const second = taskModel.createTask(makeTaskInput({content: "Later we reticulate"}))
    taskModel.createTask(makeTaskInput({content: "Unrelated"}))
    await controller.searchService.initializeIndex()

    const legacy = await controller.searchTasks("reticulate")
    expect(legacy).toHaveLength(100)
    expect(legacy.every(({task}) => task.branchId === project.id)).toBe(true)

    const request = {query: "reticulate", projectIds: ["main"], limit: 1}
    const firstPage = await controller.searchTaskPage(request)
    expect(firstPage.items.map(({task}) => task.id)).toEqual([first.id])
    expect(firstPage.items[0].matches[0].indices).toEqual([[0, 9]])
    expect(firstPage.total).toBe(2)
    const secondPage = await controller.searchTaskPage({...request, offset: 1})
    expect(secondPage.items.map(({task}) => task.id)).toEqual([second.id])
    expect(secondPage.total).toBe(2)
  })

  it.each(["", "reticulate"])("restarts paging when a task moves without changing result order for query %j", async (query) => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    const first = taskModel.createTask(makeTaskInput({content: "reticulate", scheduled: {date: "2026-12-16"}}))
    const later = taskModel.createTask(makeTaskInput({content: "Later reticulate", scheduled: {date: "2026-12-18"}}))
    await controller.searchService.initializeIndex()

    const request = {query, projectIds: ["main"], limit: 1}
    const initial = await controller.searchTaskPage(request)
    expect(initial.items[0].task).toMatchObject({id: first.id, scheduled: {date: "2026-12-16"}})

    db.prepare("UPDATE tasks SET scheduled_date = ? WHERE id = ?").run("2026-12-17", first.id)
    const next = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})
    expect(next.items[0].task).toMatchObject({id: first.id, scheduled: {date: "2026-12-17"}})
    const rest = await controller.searchTaskPage({...request, offset: 1, revision: next.revision})
    expect(rest.items[0].task.id).toBe(later.id)
  })

  it("restarts paging when a result's tag is removed without editing its task", async () => {
    const {db: database, taskModel, tagModel, controller} = makeHarness()
    db = database
    const tag = tagModel.createTag({branchId: "main", name: "Travel", color: "red"})
    const first = taskModel.createTask(makeTaskInput({orderIndex: 1, tags: [tag.id]}))
    taskModel.createTask(makeTaskInput({orderIndex: 2}))

    const request = {query: "", projectIds: ["main"], limit: 1}
    const initial = await controller.searchTaskPage(request)
    expect(initial.items[0].task).toMatchObject({id: first.id, tags: [{id: tag.id}]})

    tagModel.deleteTag(tag.id)
    const next = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})
    expect(next.items[0].task).toMatchObject({id: first.id, tags: []})
  })

  it("hydrates only the returned page while tracking edits to matching tasks and their tags", async () => {
    const {db: database, taskModel, tagModel, controller} = makeHarness()
    db = database
    const tag = tagModel.createTag({branchId: "main", name: "Travel", color: "red"})
    const unrelated = tagModel.createTag({branchId: "main", name: "Unrelated", color: "red"})
    const first = taskModel.createTask(makeTaskInput({content: "Travel plan", orderIndex: 1, tags: [tag.id]}))
    const second = taskModel.createTask(makeTaskInput({content: "Travel notes", orderIndex: 2}))
    await controller.searchService.initializeIndex()
    const prepare = vi.spyOn(db, "prepare")

    const request = {query: "", projectIds: ["main"], limit: 1}
    const initial = await controller.searchTaskPage(request)
    expect(initial).toMatchObject({items: [{task: {id: first.id, content: "Travel plan", tags: [{name: "Travel"}]}}], total: 2})
    expect(prepare.mock.calls.filter(([sql]) => sql.includes("t.content") || sql.includes("AS tags_json"))).toEqual([
      [expect.stringMatching(/WHERE t\.id = \?/)],
    ])

    tagModel.updateTag(unrelated.id, {name: "Unused"})
    const next = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})
    expect(next).toMatchObject({items: [{task: {id: second.id}}], revision: initial.revision})

    db.prepare("UPDATE tags SET name = ? WHERE id = ?").run("Renamed", tag.id)
    const renamed = await controller.searchTaskPage({...request, offset: 1, revision: next.revision})
    expect(renamed.items[0].task).toMatchObject({id: first.id, tags: [{name: "Renamed"}]})
    expect(renamed.revision).not.toBe(next.revision)

    db.prepare("UPDATE tasks SET content = ?, updated_at = ? WHERE id = ?").run("Travel info", "2099-01-01T00:00:00.000Z", first.id)
    const edited = await controller.searchTaskPage({...request, offset: 1, revision: renamed.revision})
    expect(edited.items[0].task).toMatchObject({id: first.id, content: "Travel info"})
    expect(edited.revision).not.toBe(renamed.revision)
  })

  it("restarts paging when an indexed body changes within the same timestamp", async () => {
    const {db: database, taskModel, controller} = makeHarness()
    db = database
    vi.useFakeTimers({toFake: ["Date"]})
    try {
      const first = taskModel.createTask(makeTaskInput({content: "Travel plan", orderIndex: 1}))
      taskModel.createTask(makeTaskInput({orderIndex: 2}))
      await controller.searchService.initializeIndex()
      const request = {query: "", projectIds: ["main"], limit: 1}
      const initial = await controller.searchTaskPage(request)

      await controller.updateTask(first.id, {content: "Travel info"})
      const next = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})

      expect(next.revision).not.toBe(initial.revision)
      expect(next.items[0].task).toMatchObject({id: first.id, content: "Travel info", updatedAt: first.updatedAt})
    } finally {
      vi.useRealTimers()
    }
  })

  it("restarts paging when a result's project is renamed", async () => {
    const {db: database, taskModel, branchModel, controller} = makeHarness()
    db = database
    const project = branchModel.createBranch({name: "Before"})
    taskModel.createTask(makeTaskInput({branchId: project.id, orderIndex: 1}))
    taskModel.createTask(makeTaskInput({branchId: project.id, orderIndex: 2}))

    const request = {query: "", projectIds: [project.id], limit: 1}
    const initial = await controller.searchTaskPage(request)
    expect(initial.items[0].branch.name).toBe("Before")

    branchModel.updateBranch(project.id, {name: "After"})
    const next = await controller.searchTaskPage({...request, offset: 1, revision: initial.revision})
    expect(next.items[0]).toMatchObject({task: {id: initial.items[0].task.id}, branch: {name: "After"}})
  })

  it("combines groups, pages a filter-only range and counts both endpoints", async () => {
    const {db: database, taskModel, branchModel, controller} = makeHarness()
    db = database
    const other = branchModel.createBranch({name: "Other project"})
    const excluded = branchModel.createBranch({name: "Excluded project"})
    const start = "2026-12-16"
    const end = "2027-03-26"
    const first = taskModel.createTask(makeTaskInput({scheduled: {date: start}}))
    const last = taskModel.createTask(makeTaskInput({branchId: other.id, status: "done", scheduled: {date: end}}))
    const undated = taskModel.createTask(makeTaskInput({status: "backlog", scheduled: null}))
    taskModel.createTask(makeTaskInput({branchId: excluded.id, scheduled: {date: start}}))
    taskModel.createTask(makeTaskInput({status: "cancelled", scheduled: {date: start}}))
    taskModel.createTask(makeTaskInput({scheduled: {date: "2027-03-27"}}))
    taskModel.createTask(makeTaskInput({scheduled: {date: start}, deletedAt: "2027-03-27T00:00:00Z"}))

    const request = {
      query: "",
      projectIds: ["main", other.id],
      statuses: ["in_progress", "done", "backlog"],
      plannedDate: {kind: "range", start, end},
    }
    const firstPage = await controller.searchTaskPage({...request, limit: 1})
    expect(firstPage.items.map(({task}) => task.id)).toEqual([first.id])
    expect(firstPage.total).toBe(2)
    expect((await controller.searchTaskPage({...request, offset: 1})).items.map(({task}) => task.id)).toEqual([last.id])
    expect((await controller.searchTaskPage({...request, plannedDate: {kind: "undated"}})).items.map(({task}) => task.id)).toEqual([undated.id])
    expect((await controller.searchTaskPage({...request, plannedDate: {kind: "date", date: start}})).total).toBe(1)
    expect((await controller.searchTaskPage({...request, plannedDate: {kind: "range", start, end: start}})).total).toBe(1)
  })

  it("reads current project, status, schedule, milestone and live tags without a task reindex", async () => {
    const {db: database, taskModel, branchModel, milestoneModel, tagModel, controller} = makeHarness()
    db = database
    const other = branchModel.createBranch({name: "Other project"})
    const firstMilestone = milestoneModel.createMilestone({branchId: "main", name: "First", description: "", targetDate: null})
    const nextMilestone = milestoneModel.createMilestone({branchId: other.id, name: "Next", description: "", targetDate: null})
    const firstTag = tagModel.createTag({branchId: "main", name: "First", color: "red"})
    const nextTag = tagModel.createTag({branchId: other.id, name: "Next", color: "red"})
    const task = taskModel.createTask(makeTaskInput({content: "reticulate", tags: [firstTag.id], milestoneId: firstMilestone.id}))
    await controller.searchService.initializeIndex()

    const request = {
      query: "reticulate",
      projectIds: ["main", other.id],
      milestoneIds: [firstMilestone.id, nextMilestone.id],
      tagIds: [firstTag.id, nextTag.id],
    }
    expect((await controller.searchTaskPage(request)).total).toBe(1)
    milestoneModel.deleteMilestone(firstMilestone.id)
    expect((await controller.searchTaskPage(request)).total).toBe(0)

    taskModel.updateTask(task.id, {branchId: other.id, status: "backlog", scheduled: null, milestoneId: nextMilestone.id, tags: [nextTag.id]})
    expect((await controller.searchTaskPage({...request, projectIds: ["main"]})).total).toBe(0)
    const moved = {...request, projectIds: [other.id], statuses: ["backlog"], plannedDate: {kind: "undated"}}
    const page = await controller.searchTaskPage(moved)
    expect(page.total).toBe(1)
    expect(page.items[0]).toMatchObject({task: {id: task.id, milestoneId: nextMilestone.id, tags: [{id: nextTag.id}]}, branch: {id: other.id}})
    tagModel.deleteTag(nextTag.id)
    expect((await controller.searchTaskPage(moved)).total).toBe(0)
  })
})
