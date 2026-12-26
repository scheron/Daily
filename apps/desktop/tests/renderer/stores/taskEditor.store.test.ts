// @ts-nocheck
import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {beforeEach, describe, expect, it, vi} from "vitest"

import {toTaskRelationId} from "@daily/protocol"

import {mockBridgeIPC} from "../../helpers/bridgeIPC"

function makeTask(overrides = {}) {
  return {
    id: "task-1",
    branchId: "main",
    milestoneId: null,
    content: "hello",
    tags: [],
    estimatedTime: 1800,
    spentTime: 0,
    status: "in_progress",
    priority: "none",
    scheduled: {date: "2026-06-20", time: "09:00:00", timezone: "UTC"},
    minimized: false,
    orderIndex: 1024,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    deletedAt: null,
    attachments: [],
    ...overrides,
  }
}

function bridgeForEditor(overrides = {}) {
  return mockBridgeIPC({
    "tasks:create": vi.fn().mockResolvedValue({}),
    "tasks:update": vi.fn().mockResolvedValue({}),
    "tasks:move-to-branch": vi.fn().mockResolvedValue({}),
    "tasks:move-by-order": vi.fn().mockResolvedValue({}),
    "relations:set": vi.fn().mockResolvedValue({}),
    ...overrides,
  })
}

async function setupStores(seed = []) {
  const {useTasksStore} = await import("../../../src/renderer/src/stores/tasks")
  const {useTaskEditorStore} = await import("../../../src/renderer/src/stores/task-editor")
  const {useTaskRelationsStore} = await import("../../../src/renderer/src/stores/task-relations")
  const tasks = useTasksStore()
  const relations = useTaskRelationsStore()
  const editor = useTaskEditorStore()
  tasks.tasks = seed
  return {tasks, relations, editor}
}

describe("taskEditorStore — state + computeds", () => {
  beforeEach(() => {
    bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("starts empty: isOpen=false, isNew=false, isDirty=false", async () => {
    const {editor} = await setupStores()
    expect(editor.draft).toBeNull()
    expect(editor.editingTaskId).toBeNull()
    expect(editor.isOpen).toBe(false)
    expect(editor.isNew).toBe(false)
    expect(editor.isDirty).toBe(false)
  })
})

describe("taskEditorStore — seeding", () => {
  beforeEach(() => {
    bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("open seeds the draft from an existing task", async () => {
    const task = makeTask({id: "abc", content: "X"})
    const {editor} = await setupStores([task])

    await editor.open("abc")

    expect(editor.isOpen).toBe(true)
    expect(editor.isNew).toBe(false)
    expect(editor.isDirty).toBe(false)
    expect(editor.editingTaskId).toBe("abc")
    expect(editor.draft?.content).toBe("X")
  })

  it("does not open a soft-deleted task resolved from storage", async () => {
    bridgeForEditor({"tasks:get-one": vi.fn().mockResolvedValue(makeTask({id: "gone", deletedAt: "2026-01-02T00:00:00Z"}))})
    const {editor} = await setupStores()

    await editor.open("gone")

    expect(editor.isOpen).toBe(false)
    expect(editor.draft).toBeNull()
  })

  it("openNew seeds an empty draft with defaults", async () => {
    const {editor} = await setupStores()
    editor.openNew({branchId: "main"})

    expect(editor.isOpen).toBe(true)
    expect(editor.isNew).toBe(true)
    expect(editor.isDirty).toBe(false)
    expect(editor.editingTaskId).toBeNull()
    expect(editor.draft?.content).toBe("")
    expect(editor.draft?.status).toBe("backlog")
    expect(editor.draft?.scheduled).toBeNull()
    expect(editor.draft?.branchId).toBe("main")
  })

  it("clear resets everything", async () => {
    const {editor} = await setupStores([makeTask()])
    await editor.open("task-1")
    editor.clear()

    expect(editor.draft).toBeNull()
    expect(editor.editingTaskId).toBeNull()
    expect(editor.isOpen).toBe(false)
  })
})

describe("taskEditorStore — patch + discard", () => {
  beforeEach(() => {
    bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("patch on an existing draft marks isDirty true", async () => {
    const {editor} = await setupStores([makeTask({content: "before"})])
    await editor.open("task-1")
    expect(editor.isDirty).toBe(false)

    editor.patch({content: "after"})
    expect(editor.draft?.content).toBe("after")
    expect(editor.isDirty).toBe(true)
  })

  it("patch back to the original value clears isDirty", async () => {
    const {editor} = await setupStores([makeTask({content: "before"})])
    await editor.open("task-1")
    editor.patch({content: "after"})
    expect(editor.isDirty).toBe(true)

    editor.patch({content: "before"})
    expect(editor.isDirty).toBe(false)
  })

  it("patch on a new draft marks isDirty once content is non-empty", async () => {
    const {editor} = await setupStores()
    editor.openNew({date: "2026-06-20", branchId: "main"})
    expect(editor.isDirty).toBe(false)

    editor.patch({content: "hello"})
    expect(editor.isDirty).toBe(true)
  })

  it("discard reverts draft to its base on an existing draft", async () => {
    const {editor} = await setupStores([makeTask({content: "before"})])
    await editor.open("task-1")
    editor.patch({content: "after"})

    editor.discard()
    expect(editor.draft?.content).toBe("before")
    expect(editor.isDirty).toBe(false)
  })

  it("discard clears entirely on a new draft", async () => {
    const {editor} = await setupStores()
    editor.openNew({date: "2026-06-20", branchId: "main"})
    editor.patch({content: "hello"})

    editor.discard()
    expect(editor.isOpen).toBe(false)
    expect(editor.isNew).toBe(false)
  })
})

describe("taskEditorStore — commit", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("commit on an existing draft with content change writes the update and refreshes the task", async () => {
    const {tasks, editor} = await setupStores([makeTask({content: "before"})])
    await editor.open("task-1")
    editor.patch({content: "after"})

    await editor.commit()
    expect(bridge["tasks:update"]).toHaveBeenCalledWith("task-1", {content: "after"})
    expect(bridge["tasks:move-to-branch"]).not.toHaveBeenCalled()
    expect(tasks.findTaskById("task-1")?.content).toBe("after")
  })

  it("commit on a priority change writes only the priority", async () => {
    const {tasks, editor} = await setupStores([makeTask()])
    await editor.open("task-1")
    expect(editor.draft.priority).toBe("none")
    editor.patch({priority: "high"})

    await editor.commit()
    expect(bridge["tasks:update"]).toHaveBeenCalledWith("task-1", {priority: "high"})
    expect(tasks.findTaskById("task-1")?.priority).toBe("high")
  })

  it("commit assigns and clears milestoneId on an existing task", async () => {
    const {useMilestonesStore} = await import("../../../src/renderer/src/stores/milestones")
    const milestones = useMilestonesStore()
    milestones.milestones = [
      {
        id: "m-1",
        branchId: "main",
        name: "Release 1",
        description: null,
        color: "#000",
        targetDate: null,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
        deletedAt: null,
      },
    ]
    const {tasks, editor} = await setupStores([makeTask({milestoneId: null})])
    await editor.open("task-1")
    editor.patch({milestoneId: "m-1"})

    await editor.commit()
    expect(bridge["tasks:update"]).toHaveBeenCalledWith("task-1", {milestoneId: "m-1"})
    expect(tasks.findTaskById("task-1")?.milestoneId).toBe("m-1")

    editor.patch({milestoneId: null})
    await editor.commit()
    expect(bridge["tasks:update"]).toHaveBeenLastCalledWith("task-1", {milestoneId: null})
    expect(tasks.findTaskById("task-1")?.milestoneId).toBeNull()
  })

  it("commit on a date change writes the rescheduled date", async () => {
    const {tasks, editor} = await setupStores([makeTask({scheduled: {date: "2026-06-20", time: "09:00:00", timezone: "UTC"}})])
    await editor.open("task-1")
    editor.patch({scheduled: {date: "2026-06-21", time: "09:00:00", timezone: "UTC"}})

    await editor.commit()
    expect(bridge["tasks:update"]).toHaveBeenCalledWith("task-1", {scheduled: {date: "2026-06-21"}})
    expect(tasks.findTaskById("task-1")?.scheduled?.date).toBe("2026-06-21")
  })

  it("commit on a branch change moves the task to the new project", async () => {
    const {tasks, editor} = await setupStores([makeTask({branchId: "main"})])
    await editor.open("task-1")
    editor.patch({branchId: "personal"})

    await editor.commit()
    expect(bridge["tasks:move-to-branch"]).toHaveBeenCalledWith("task-1", "personal")
    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
    expect(tasks.findTaskById("task-1")?.branchId).toBe("personal")
  })

  it("a project change drops the old project's tags and milestone from the draft unless the same patch names new ones", async () => {
    const workTag = {id: "work", name: "work", color: "#000", branchId: "main"}
    const {editor} = await setupStores([makeTask({tags: [workTag], milestoneId: "m-main"})])
    await editor.open("task-1")

    editor.patch({branchId: "main"})
    expect(editor.draft).toMatchObject({tags: [workTag], milestoneId: "m-main"})

    editor.patch({branchId: "personal"})
    expect(editor.draft).toMatchObject({tags: [], milestoneId: null})

    editor.patch({branchId: "main", tags: [workTag], milestoneId: "m-main"})
    expect(editor.draft).toMatchObject({tags: [workTag], milestoneId: "m-main"})
  })

  it("commit on a new draft creates the task in storage and the store", async () => {
    const {tasks, editor} = await setupStores()
    editor.openNew({branchId: "main"})
    editor.patch({content: "fresh"})

    await editor.commit()
    expect(bridge["tasks:create"]).toHaveBeenCalledWith(
      expect.objectContaining({content: "fresh", branchId: "main", status: "backlog", scheduled: null}),
    )
    expect(editor.editingTaskId).toBeTruthy()
    expect(tasks.findTaskById(editor.editingTaskId)).toMatchObject({content: "fresh", branchId: "main", status: "backlog", scheduled: null})
  })

  it("commit clears isDirty by reseeding the base", async () => {
    const {editor} = await setupStores([makeTask({content: "before"})])
    await editor.open("task-1")
    editor.patch({content: "after"})
    expect(editor.isDirty).toBe(true)

    await editor.commit()
    expect(editor.isDirty).toBe(false)
  })

  it.each(["existing", "new"])("commitAndClose closes the %s task after saving", async (kind) => {
    const {editor} = await setupStores(kind === "new" ? [] : [makeTask({content: "before"})])
    if (kind === "new") editor.openNew({branchId: "main", milestoneId: null})
    else await editor.open("task-1")
    editor.patch({content: "after"})

    await editor.commitAndClose()
    expect(editor.isOpen).toBe(false)
  })
})

describe("taskEditorStore — backlog coupling", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("couples_TC-15_status_and_schedule_so_picking_backlog_clears_the_date_and_picking_a_date_plans_it_as_todo", async () => {
    const {editor} = await setupStores([makeTask({status: "in_progress", scheduled: {date: "2026-06-20", time: "09:00:00", timezone: "UTC"}})])
    await editor.open("task-1")

    editor.patch({status: "backlog"})
    expect(editor.draft?.status).toBe("backlog")
    expect(editor.draft?.scheduled).toBeNull()

    editor.patch({scheduled: {date: "2026-07-01", time: "10:00:00", timezone: "UTC"}})
    expect(editor.draft?.status).toBe("todo")
    expect(editor.draft?.scheduled).toEqual({date: "2026-07-01", time: "10:00:00", timezone: "UTC"})
  })

  it.each(["todo", "in_progress", "ready_for_agent", "ready_to_merge"])("retains explicit %s when scheduling and moving its day", async (status) => {
    const {editor} = await setupStores()
    editor.openNew({branchId: "main"})
    editor.patch({status, scheduled: {date: "2026-07-01", time: "10:00:00", timezone: "UTC"}})
    editor.patch({scheduled: {date: "2026-07-02", time: "10:00:00", timezone: "UTC"}})
    expect(editor.draft).toMatchObject({status, scheduled: {date: "2026-07-02"}})
  })

  it("clearing a To Do draft's day returns it to undated Backlog", async () => {
    const {editor} = await setupStores()
    editor.openNew({branchId: "main"})
    editor.patch({scheduled: {date: "2026-07-01", time: "10:00:00", timezone: "UTC"}})
    editor.patch({scheduled: null})
    expect(editor.draft).toMatchObject({status: "backlog", scheduled: null})
  })

  it("seeds_TC-16_a_brand_new_draft_as_backlog_with_no_schedule", async () => {
    const {editor} = await setupStores()
    editor.openNew({branchId: "main"})

    expect(editor.isOpen).toBe(true)
    expect(editor.draft?.status).toBe("backlog")
    expect(editor.draft?.scheduled).toBeNull()
  })

  it("commits_TC-6_a_picked_date_on_a_backlog_task_as_one_combined_write_never_a_status_update_followed_by_a_move", async () => {
    const {tasks, editor} = await setupStores([makeTask({status: "backlog", scheduled: null})])
    await editor.open("task-1")

    editor.patch({scheduled: {date: "2026-07-01", time: "10:00:00", timezone: "UTC"}})
    await editor.commit()

    expect(bridge["tasks:update"]).toHaveBeenCalledTimes(1)
    expect(bridge["tasks:update"]).toHaveBeenCalledWith(
      "task-1",
      expect.objectContaining({status: "todo", scheduled: {date: "2026-07-01", time: "10:00:00", timezone: "UTC"}}),
    )
    expect(tasks.findTaskById("task-1")).toMatchObject({status: "todo", scheduled: {date: "2026-07-01"}})
  })

  it.each([
    ["sends only the status when picking Backlog", false, {status: "backlog"}],
    ["sends an explicit date clear with the selected Backlog status", true, {status: "backlog", scheduled: null}],
  ])("%s", async (_name, clearDate, update) => {
    const task = makeTask({status: "ready_for_agent"})
    const {tasks, editor} = await setupStores([task])
    await editor.open(task.id)

    if (clearDate) editor.patch({scheduled: null})
    editor.patch({status: "backlog"})
    await editor.commit()

    expect(tasks.findTaskById(task.id)).toMatchObject({status: "backlog", scheduled: null})
    expect(bridge["tasks:update"].mock.calls).toEqual([[task.id, update]])
  })
})

describe("taskEditorStore — Ready dates", () => {
  beforeEach(() => {
    bridgeForEditor()
    setActivePinia(createPinia())
  })

  async function setupReadyEditor(task) {
    const {tasks, editor} = await setupStores([task])
    await editor.open(task.id)
    return {tasks, editor}
  }

  it("commits clearing the optional day without changing readiness", async () => {
    const {tasks, editor} = await setupReadyEditor(makeTask({status: "ready_for_agent"}))
    editor.patch({scheduled: null})
    await editor.commit()
    expect(tasks.findTaskById("task-1")).toMatchObject({status: "ready_for_agent", scheduled: null})
    expect(editor.isDirty).toBe(false)
  })

  it("commits Backlog to undated Ready through an explicit status update", async () => {
    const {tasks, editor} = await setupReadyEditor(makeTask({status: "backlog", scheduled: null}))
    editor.patch({status: "ready_for_agent"})
    await editor.commit()
    expect(tasks.findTaskById("task-1")).toMatchObject({status: "ready_for_agent", scheduled: null})
    expect(editor.isDirty).toBe(false)
  })
})

describe("taskEditorStore — external sync", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("reflects an external status change while open and not dirty", async () => {
    const initial = makeTask({id: "abc", status: "in_progress"})
    const {tasks, editor} = await setupStores([initial])

    await editor.open("abc")
    await nextTick()
    expect(editor.draft?.status).toBe("in_progress")

    tasks.tasks = [{...initial, status: "done", updatedAt: "2026-01-02T00:00:00Z"}]
    await nextTick()

    expect(editor.draft?.status).toBe("done")
    expect(editor.isDirty).toBe(false)
  })

  it("does not clobber unsaved edits when the task changes externally", async () => {
    const initial = makeTask({id: "abc", status: "in_progress", content: "before"})
    const {tasks, editor} = await setupStores([initial])

    await editor.open("abc")
    await nextTick()
    editor.patch({content: "my edits"})

    tasks.tasks = [{...initial, status: "done", updatedAt: "2026-01-02T00:00:00Z"}]
    await nextTick()

    expect(editor.draft?.content).toBe("my edits")
    expect(editor.draft?.status).toBe("in_progress")
  })

  it("keeps externally logged time in a content draft through save", async () => {
    const initial = makeTask({spentTime: 50})
    const {tasks, editor} = await setupStores([initial])

    await editor.open(initial.id)
    editor.patch({content: "my edits"})
    const logged = {...initial, spentTime: 61}
    tasks.tasks = [logged]
    await nextTick()

    expect(editor.draft).toMatchObject({content: "my edits", spentTime: 61})

    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [{...logged, content: "my edits", spentTime: 72}]}})

    await editor.commit()
    await nextTick()

    expect(editor.draft?.spentTime).toBe(72)
    expect(editor.isDirty).toBe(false)
    expect(bridge["tasks:update"].mock.calls).toEqual([[initial.id, {content: "my edits"}]])
  })

  it("refreshes Spent when completion logs more time during a manual save", async () => {
    const initial = makeTask({spentTime: 50})
    const {editor} = await setupStores([initial])

    await editor.open(initial.id)
    editor.patch({spentTime: 120, status: "done"})

    bridge["tasks:update"].mockResolvedValueOnce({tasks: {upserted: [{...initial, spentTime: 131, status: "done"}]}})

    await editor.commit()
    await nextTick()

    expect(editor.draft?.spentTime).toBe(131)
    expect(editor.isDirty).toBe(false)
  })

  it("adds a manual Spent edit once on top of time logged since the draft opened", async () => {
    const task = makeTask({spentTime: 600})
    const release = Promise.withResolvers()
    let persisted = {...task, spentTime: 720}
    bridgeForEditor({
      async "tasks:update"(_id, updates, spentTimeDelta) {
        await release.promise
        const spentTime = spentTimeDelta === undefined ? (updates.spentTime ?? persisted.spentTime) : persisted.spentTime + spentTimeDelta
        persisted = {...persisted, ...updates, spentTime}
        return {tasks: {upserted: [persisted]}}
      },
    })
    const {tasks, editor} = await setupStores([task])

    await editor.open(task.id)
    editor.patch({spentTime: 1500})
    tasks.tasks = [persisted]
    await nextTick()

    const rebasedSpent = editor.draft?.spentTime
    const save = editor.commit()
    const repeatedSave = editor.commit()
    const predictedSpent = tasks.findTaskById(task.id)?.spentTime
    release.resolve()
    await Promise.all([save, repeatedSave])

    expect(rebasedSpent).toBe(1620)
    expect(predictedSpent).toBe(1620)
    expect(persisted.spentTime).toBe(1620)
    expect(editor.draft?.spentTime).toBe(1620)
    expect(editor.isDirty).toBe(false)
  })
})

describe("taskEditorStore — relations in the draft", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForEditor()
    setActivePinia(createPinia())
  })

  function makeRelation(blockerId, blockedId, overrides = {}) {
    return {
      id: toTaskRelationId(blockerId, blockedId),
      blockerId,
      blockedId,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      deletedAt: null,
      ...overrides,
    }
  }

  it("carries_TC-20_relations_through_open_patch_commit_an_external_arrival_and_discard", async () => {
    const {relations, editor} = await setupStores([
      makeTask({id: "A", branchId: "P"}),
      makeTask({id: "B", branchId: "P"}),
      makeTask({id: "C", branchId: "P"}),
      makeTask({id: "D", branchId: "P"}),
      makeTask({id: "E", branchId: "P"}),
      makeTask({id: "F", branchId: "P"}),
    ])
    relations.relations = [makeRelation("A", "B"), makeRelation("C", "B"), makeRelation("B", "D")]

    await editor.open("B")
    expect(editor.draft?.blockedBy).toEqual(["A", "C"])
    expect(editor.draft?.blocks).toEqual(["D"])
    expect(editor.isDirty).toBe(false)

    editor.patch({blockedBy: ["A"]})
    expect(editor.isDirty).toBe(true)

    await editor.commit()
    expect(bridge["relations:set"]).toHaveBeenCalledTimes(1)
    expect(bridge["relations:set"]).toHaveBeenCalledWith("B", {blockedBy: ["A"], blocks: ["D"]})
    expect(relations.relatedTasksByTaskId.get("B")?.blockedBy.map((task) => task.id)).toEqual(["A"])
    expect(relations.relatedTasksByTaskId.get("B")?.blocks.map((task) => task.id)).toEqual(["D"])
    expect(editor.isDirty).toBe(false)

    relations.relations = [makeRelation("A", "B"), makeRelation("B", "D"), makeRelation("E", "B")]
    await nextTick()
    expect(editor.draft?.blockedBy).toEqual(["A", "E"])
    expect(editor.draft?.blocks).toEqual(["D"])
    expect(editor.isDirty).toBe(false)

    editor.patch({blocks: ["D", "F"]})
    expect(editor.isDirty).toBe(true)

    relations.relations = [...relations.relations, makeRelation("B", "C")]
    await nextTick()
    expect(editor.draft?.blockedBy).toEqual(["A", "E"])
    expect(editor.draft?.blocks).toEqual(["D", "F"])
    expect(editor.isDirty).toBe(true)

    editor.discard()
    expect(editor.draft?.blockedBy).toEqual(["A", "E"])
    expect(editor.draft?.blocks).toEqual(["D", "C"])
    expect(editor.isDirty).toBe(false)

    editor.patch({branchId: "Q"})
    expect(editor.draft?.blockedBy).toEqual([])
    expect(editor.draft?.blocks).toEqual([])

    editor.openNew({branchId: "P"})
    editor.patch({content: "New task"})
    editor.patch({blockedBy: ["A"]})

    await editor.commit()
    const createdId = editor.editingTaskId
    expect(createdId).toBeTruthy()
    expect(bridge["relations:set"]).toHaveBeenLastCalledWith(createdId, {blockedBy: ["A"], blocks: []})
    expect(relations.relatedTasksByTaskId.get(createdId)?.blockedBy.map((task) => task.id)).toEqual(["A"])
  })
})

describe("taskEditorStore — pending subtasks and comments", () => {
  let bridge

  beforeEach(() => {
    bridge = bridgeForEditor()
    setActivePinia(createPinia())
  })

  it("counts pending items as unsaved changes and drops them on clear", async () => {
    const {editor} = await setupStores()
    editor.openNew({branchId: "main"})
    expect(editor.isDirty).toBe(false)

    editor.addPendingSubtask("buy milk")
    expect(editor.isDirty).toBe(true)

    editor.clear()
    expect(editor.pendingSubtasks).toEqual([])
    editor.openNew({branchId: "main"})
    editor.addPendingComment("note")
    expect(editor.isDirty).toBe(true)
    editor.openNew({branchId: "main"})
    expect(editor.pendingComments).toEqual([])
  })

  it("writes them in order against the created task on commit", async () => {
    const {editor} = await setupStores()
    const calls = []
    window.BridgeIPC["subtasks:create"] = vi.fn(async (taskId, content) => {
      calls.push(["sub", taskId, content])
      return {subtasks: {upserted: [{id: `s-${content}`}]}}
    })
    window.BridgeIPC["subtasks:update"] = vi.fn(async (id, updates) => {
      calls.push(["done", id, updates])
      return {subtasks: {upserted: [{id, ...updates}]}}
    })
    window.BridgeIPC["comments:create"] = vi.fn(async (taskId, content) => {
      calls.push(["com", taskId, content])
      return {}
    })

    editor.openNew({branchId: "main"})
    editor.patch({content: "fresh"})
    editor.addPendingSubtask("a")
    editor.addPendingSubtask("b")
    editor.updatePendingSubtask(editor.pendingSubtasks[1].id, {done: true})
    editor.addPendingComment("hello")
    await editor.commit()

    const createdId = editor.editingTaskId
    expect(createdId).toBeTruthy()
    expect(calls).toEqual([
      ["sub", createdId, "a"],
      ["sub", createdId, "b"],
      ["done", "s-b", {done: true}],
      ["com", createdId, "hello"],
    ])
    expect(editor.pendingSubtasks).toEqual([])
  })

  it("attempts every item when one write fails and says how many were lost", async () => {
    const {editor} = await setupStores()
    const created = []
    window.BridgeIPC["subtasks:create"] = vi.fn(async (_taskId, content) => {
      if (content === "a") throw new Error("boom")
      created.push(content)
      return {subtasks: {upserted: [{id: `s-${content}`}]}}
    })
    window.BridgeIPC["comments:create"] = vi.fn(async (_taskId, content) => {
      created.push(content)
      return {}
    })

    editor.openNew({branchId: "main"})
    editor.patch({content: "fresh"})
    editor.addPendingSubtask("a")
    editor.addPendingSubtask("b")
    editor.addPendingComment("hello")
    await editor.commit()

    expect(created).toEqual(["b", "hello"])
    expect(bridge["toast:publish"]).toHaveBeenCalledTimes(1)
    expect(bridge["toast:publish"]).toHaveBeenCalledWith(expect.objectContaining({type: "error"}))
  })

  it("writes an item added while the others are being written", async () => {
    const {editor} = await setupStores()
    const created = []
    window.BridgeIPC["subtasks:create"] = vi.fn(async (_taskId, content) => {
      created.push(content)
      if (content === "a") {
        editor.addPendingSubtask("late")
        expect(editor.pendingSubtasks.map((item) => item.content)).toEqual(["a", "late"])
      }
      return {subtasks: {upserted: [{id: `s-${content}`}]}}
    })

    editor.openNew({branchId: "main"})
    editor.patch({content: "fresh"})
    editor.addPendingSubtask("a")
    await editor.commit()

    expect(created).toEqual(["a", "late"])
    expect(editor.pendingSubtasks).toEqual([])
  })

  it("retries a failed subtask after parent save without recreating the parent or successful subtasks [task-editor#subtask-draft]", async () => {
    const {editor} = await setupStores()
    const createSubtask = vi.fn(async (_taskId, content) => ({subtasks: {upserted: [{id: content}]}}))
    window.BridgeIPC["subtasks:create"] = createSubtask.mockRejectedValueOnce(new Error("boom"))
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("Try again")
    editor.addPendingSubtask("Save this")

    expect(await editor.commit()).toBe(false)
    const createdId = editor.editingTaskId
    expect(createdId).toBeTruthy()
    expect(editor.isDirty).toBe(true)
    expect(editor.pendingSubtasks.map((item) => item.content)).toEqual(["Try again"])
    expect(await editor.commit()).toBe(true)
    expect(bridge["tasks:create"]).toHaveBeenCalledTimes(1)
    expect(createSubtask.mock.calls).toEqual([
      [createdId, "Try again"],
      [createdId, "Save this"],
      [createdId, "Try again"],
    ])
    expect(editor.pendingSubtasks).toEqual([])
  })

  it("retries a failed completion on the already created subtask [task-editor#subtask-draft]", async () => {
    const {editor} = await setupStores()
    const createSubtask = vi.fn().mockResolvedValue({subtasks: {upserted: [{id: "saved-child"}]}})
    const updateSubtask = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue({subtasks: {upserted: [{id: "saved-child", done: true}]}})
    window.BridgeIPC["subtasks:create"] = createSubtask
    window.BridgeIPC["subtasks:update"] = updateSubtask
    editor.openNew({branchId: "main", milestoneId: null})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("Child")
    const id = editor.pendingSubtasks[0].id
    editor.updatePendingSubtask(id, {done: true})

    expect(await editor.commit()).toBe(false)
    const createdId = editor.editingTaskId
    expect(editor.isDirty).toBe(true)
    expect(editor.pendingSubtasks).toEqual([expect.objectContaining({id, done: true})])
    editor.updatePendingSubtask(id, {content: "Revised child"})
    expect(await editor.commit()).toBe(true)

    expect(createSubtask).toHaveBeenCalledExactlyOnceWith(createdId, "Child")
    expect(updateSubtask.mock.calls).toEqual([
      ["saved-child", {done: true}],
      ["saved-child", {content: "Revised child", done: true}],
    ])
    expect(editor.isDirty).toBe(false)
  })

  it.each([
    ["retries an unchanged failed deletion", false],
    ["saves a rename in place of a failed deletion", true],
  ])("%s on the next save [task-editor#subtask-draft]", async (_label, rename) => {
    const {editor} = await setupStores()
    const creating = Promise.withResolvers()
    const deleting = Promise.withResolvers()
    const createSubtask = vi.fn(() => creating.promise)
    const deleteSubtask = vi
      .fn()
      .mockImplementationOnce(() => deleting.promise)
      .mockResolvedValue({subtasks: {removed: ["saved-child"]}})
    const updateSubtask = vi.fn().mockResolvedValue({subtasks: {upserted: [{id: "saved-child", content: "Renamed child"}]}})
    window.BridgeIPC["subtasks:create"] = createSubtask
    window.BridgeIPC["subtasks:delete"] = deleteSubtask
    window.BridgeIPC["subtasks:update"] = updateSubtask
    editor.openNew({branchId: "main"})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("Child")
    const id = editor.pendingSubtasks[0].id

    const save = editor.commit()
    await vi.waitFor(() => expect(createSubtask).toHaveBeenCalled())
    const removalFinished = vi.fn()
    const remove = editor.removePendingSubtask(id).then(removalFinished)
    creating.resolve({subtasks: {upserted: [{id: "saved-child"}]}})
    await vi.waitFor(() => expect(deleteSubtask).toHaveBeenCalled())
    expect(removalFinished).not.toHaveBeenCalled()
    expect(editor.pendingSubtasks.map((item) => item.id)).toEqual([id])
    expect(editor.updatePendingSubtask(id, {content: "Still deleting"})).toBe(false)

    deleting.reject(new Error("boom"))
    await remove
    expect(removalFinished).toHaveBeenCalledWith(false)
    expect(await save).toBe(false)
    expect(editor.isDirty).toBe(true)
    expect(editor.pendingSavedSubtaskIds).toEqual(new Set(["saved-child"]))
    if (rename) expect(editor.updatePendingSubtask(id, {content: "Renamed child"})).toBe(true)

    expect(await editor.commit()).toBe(true)
    expect(updateSubtask.mock.calls).toEqual(rename ? [["saved-child", {content: "Renamed child"}]] : [])
    expect(deleteSubtask.mock.calls).toEqual(rename ? [["saved-child"]] : [["saved-child"], ["saved-child"]])
    expect(createSubtask).toHaveBeenCalledTimes(1)
    expect(editor.pendingSubtasks).toEqual([])
    expect(editor.isDirty).toBe(false)
  })

  it("uses the last stored values when editing after a failed deletion [task-editor#subtask-draft]", async () => {
    const {editor} = await setupStores()
    const completing = Promise.withResolvers()
    const updateSubtask = vi
      .fn()
      .mockImplementationOnce(() => completing.promise)
      .mockResolvedValue({subtasks: {upserted: [{id: "saved-child", done: false}]}})
    window.BridgeIPC["subtasks:create"] = vi.fn().mockResolvedValue({subtasks: {upserted: [{id: "saved-child"}]}})
    window.BridgeIPC["subtasks:update"] = updateSubtask
    window.BridgeIPC["subtasks:delete"] = vi.fn().mockRejectedValue(new Error("boom"))
    editor.openNew({branchId: "main"})
    editor.patch({content: "Parent"})
    editor.addPendingSubtask("Child")
    const id = editor.pendingSubtasks[0].id
    editor.updatePendingSubtask(id, {done: true})

    const save = editor.commit()
    await vi.waitFor(() => expect(updateSubtask).toHaveBeenCalledExactlyOnceWith("saved-child", {done: true}))
    const remove = editor.removePendingSubtask(id)
    completing.resolve({subtasks: {upserted: [{id: "saved-child", done: true}]}})
    expect(await remove).toBe(false)
    expect(await save).toBe(false)

    expect(editor.updatePendingSubtask(id, {done: false})).toBe(true)
    expect(await editor.commit()).toBe(true)
    expect(updateSubtask.mock.calls).toEqual([
      ["saved-child", {done: true}],
      ["saved-child", {done: false}],
    ])
  })
})
