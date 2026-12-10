// @ts-nocheck
import {afterEach, describe, expect, it, vi} from "vitest"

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
})

describe("StorageController — filtered task pages", () => {
  let db

  afterEach(() => {
    db?.close()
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
