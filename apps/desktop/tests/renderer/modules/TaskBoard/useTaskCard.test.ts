import {effectScope, nextTick, ref} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {toDateLabel} from "@daily/std"

import {useBranchesStore} from "@/stores/branches"
import {useFilterStore} from "@/stores/filter"
import {useMilestonesStore} from "@/stores/milestones"
import {useSettingsStore} from "@/stores/settings"
import {useSubtasksStore} from "@/stores/subtasks"
import {useTagsStore} from "@/stores/tags"
import {useTaskCommentsStore} from "@/stores/task-comments"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTaskRelationsStore} from "@/stores/task-relations"
import {useTasksStore} from "@/stores/tasks"
import {useTaskCard} from "@/ui/modules/TaskBoard/{fragments}/TaskCard/composables/useTaskCard"
import {flushPromises} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {stubClipboard} from "../../../helpers/clipboard"
import {makeSubtask, makeTask} from "../../../helpers/taskFixtures"

import type {BaseContextMenuItem} from "@/ui/base/BaseContextMenu"
import type {BoardMode, Branch, Milestone, SettingsView, Tag, Task, TaskRelation} from "@daily/protocol"
import type {EffectScope} from "vue"

function makeBranch(overrides: Partial<Branch> = {}): Branch {
  return {
    id: "main",
    name: "Main",
    description: "",
    emoji: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

function makeAppearance(overrides: Partial<SettingsView["appearance"]> = {}): SettingsView["appearance"] {
  return {
    mode: "system",
    accent: "blue",
    base: "neutral",
    taskView: "regular",
    boardMode: "normal",
    ...overrides,
  }
}

function makeMilestone(overrides: Partial<Milestone> = {}): Milestone {
  return {
    id: "milestone-1",
    branchId: "main",
    name: "Launch",
    description: "",
    targetDate: null,
    orderIndex: 1024,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

function makeTag(name: string, branchId = "main"): Tag {
  return {
    id: name,
    name,
    color: "#123456",
    branchId,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  }
}

function makeRelation(blockerId: string, blockedId: string): TaskRelation {
  return {
    id: `${blockerId}-${blockedId}`,
    blockerId,
    blockedId,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
  }
}

function findMenuItem(items: BaseContextMenuItem[], value: string) {
  return items.find((item) => !item.separator && item.value === value)
}

function createCardVM(initialTask: Task) {
  const taskRef = ref(initialTask)
  const scope = effectScope()
  const card = scope.run(() => useTaskCard(taskRef))!
  return {card, taskRef, scope}
}

describe("useTaskCard — metrics and actions", () => {
  let scope: EffectScope | null = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
  })

  function setup(task: Task, counts: Record<string, number> = {}) {
    useTaskCommentsStore().commentCounts = counts
    const created = createCardVM(task)
    scope = created.scope
    return created.card
  }

  it("shows a task's comment count even when it carries no estimate and ignores other tasks' counts", () => {
    const withComments = setup(makeTask(), {"task-1": 3})
    expect(withComments.commentCount.value).toBe(3)
    expect(withComments.commentLabel.value).toBe("3 comments")
    expect(withComments.hasMetrics.value).toBe(true)

    scope?.stop()
    const singular = setup(makeTask(), {"task-1": 1})
    expect(singular.commentLabel.value).toBe("1 comment")

    scope?.stop()
    const unrelated = setup(makeTask(), {"another-task": 5})
    expect(unrelated.commentCount.value).toBe(0)
    expect(unrelated.commentLabel.value).toBe("")
    expect(unrelated.hasMetrics.value).toBe(false)
  })

  it("shows done over total subtasks when subtasks are added", () => {
    const card = setup(makeTask())
    expect(card.subtaskCount.value).toBeNull()

    useSubtasksStore().subtaskCounts = {"task-1": {done: 1, total: 3}}

    expect(card.subtaskCount.value).toEqual({done: 1, total: 3})
    expect(card.hasMetrics.value).toBe(true)
  })

  it("pairs time spent with estimate alongside comments", () => {
    const card = setup(makeTask({estimatedTime: 7200, spentTime: 2700}), {"task-1": 2})

    expect(card.timePair.value).toEqual({spent: "45m", estimate: "2h", hasSpent: true})
    expect(card.commentCount.value).toBe(2)
    expect(card.commentLabel.value).toBe("2 comments")
  })

  it("dashes the missing side of a time pair and returns null when neither is set", () => {
    const estimateOnly = setup(makeTask({estimatedTime: 7200}))
    expect(estimateOnly.timePair.value).toEqual({spent: "–", estimate: "2h", hasSpent: false})

    scope?.stop()
    const spentOnly = setup(makeTask({spentTime: 4800}))
    expect(spentOnly.timePair.value).toEqual({spent: "1h 20m", estimate: "–", hasSpent: true})

    scope?.stop()
    const none = setup(makeTask({estimatedTime: 0, spentTime: 0}))
    expect(none.timePair.value).toBeNull()
  })

  it("offers the Time spent action in the context menu on a task with no estimate", () => {
    const card = setup(makeTask())

    const timeSpent = findMenuItem(card.menuItems.value, "time-spent")
    expect(timeSpent).toMatchObject({value: "time-spent", label: "Time spent", children: true})
    expect(timeSpent?.disabled).toBeFalsy()
  })

  it("shows the scheduled day in the milestone frame only", () => {
    const dayLabel = toDateLabel("2026-01-01", {short: true})
    useFilterStore().setFrame("milestone")

    const milestoneCard = setup(makeTask({scheduled: {date: "2026-01-01", time: "09:00", timezone: "UTC"}, estimatedTime: 3600}))
    expect(milestoneCard.footerDayLabel.value).toBe(dayLabel)
    expect(milestoneCard.timePair.value).toEqual({spent: "–", estimate: "1h", hasSpent: false})

    useFilterStore().setFrame("day")
    expect(milestoneCard.footerDayLabel.value).toBe("")
    expect(milestoneCard.timePair.value).toEqual({spent: "–", estimate: "1h", hasSpent: false})
  })

  it("tracks whether a task has a relation chip", () => {
    const blocker = makeTask({id: "task-1"})
    useTasksStore().tasks = [blocker, makeTask({id: "task-2"})]
    useTaskRelationsStore().relations = [makeRelation("task-1", "task-2")]

    const card = setup(blocker)

    expect(card.hasRelation.value).toBe(true)
    expect(card.hasMetrics.value).toBe(true)
  })
})

describe("useTaskCard — the crumb", () => {
  let scope: EffectScope | null = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
  })

  async function setup(
    task: Task,
    {
      isAllProjects = false,
      selectedIds = ["main"],
      milestone = null,
    }: {isAllProjects?: boolean; selectedIds?: string[]; milestone?: Milestone | null} = {},
  ) {
    const settingsStore = useSettingsStore()
    await flushPromises()
    settingsStore.updateSettings({branch: {activeId: "main", isAllProjects, selectedIds}})
    useBranchesStore().branches = [makeBranch({id: "main", name: "Main"}), makeBranch({id: "leki", name: "Leki"})]
    useMilestonesStore().milestones = milestone ? [milestone] : []

    const created = createCardVM(task)
    scope = created.scope
    return created.card
  }

  it("exposes project name and milestone in all projects mode", async () => {
    const card = await setup(makeTask({branchId: "leki", milestoneId: "milestone-1"}), {
      isAllProjects: true,
      milestone: makeMilestone({branchId: "leki"}),
    })

    expect(card.projectName.value).toBe("Leki")
    expect(card.milestone.value?.name).toBe("Launch")
  })

  it("exposes project name in a multi-project selection [project-menu#several-as-all]", async () => {
    const card = await setup(makeTask({branchId: "leki"}), {selectedIds: ["main", "leki"]})

    expect(card.projectName.value).toBe("Leki")
  })

  it("reactively refreshes the saved project emoji in the crumb", async () => {
    const card = await setup(makeTask({branchId: "leki"}), {isAllProjects: true})
    const leki = useBranchesStore().branches.find((project) => project.id === "leki")!

    leki.emoji = "🚀"
    expect(card.project.value?.emoji).toBe("🚀")
    expect(card.projectName.value).toBe("Leki")

    leki.emoji = null
    expect(card.project.value?.emoji).toBeNull()
    expect(card.projectName.value).toBe("Leki")
  })

  it("exposes only the milestone inside one project", async () => {
    const card = await setup(makeTask({branchId: "leki", milestoneId: "milestone-1"}), {milestone: makeMilestone({branchId: "leki"})})

    expect(card.projectName.value).toBe("")
    expect(card.milestone.value?.name).toBe("Launch")
  })

  it("exposes only the project when the task has no milestone", async () => {
    const card = await setup(makeTask({branchId: "leki"}), {isAllProjects: true})

    expect(card.projectName.value).toBe("Leki")
    expect(card.milestone.value).toBeNull()
  })

  it("omits project and milestone when the task has neither", async () => {
    const card = await setup(makeTask())

    expect(card.projectName.value).toBe("")
    expect(card.milestone.value).toBeNull()
  })

  it("omits the built-in main project name in all projects mode", async () => {
    const card = await setup(makeTask(), {isAllProjects: true})

    expect(card.projectName.value).toBe("")
  })
})

describe("useTaskCard — compact presentation and editor opening", () => {
  let scope: EffectScope | null = null
  let bridge: ReturnType<typeof mockBridgeIPC>

  beforeEach(() => {
    bridge = mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
    vi.restoreAllMocks()
  })

  async function setup(task: Task) {
    const settings = useSettingsStore()
    await flushPromises()
    settings.updateSettings({
      appearance: makeAppearance({taskView: "compact"}),
      branch: {activeId: "main", isAllProjects: false, selectedIds: ["main"]},
    })
    const created = createCardVM(task)
    scope = created.scope
    return {card: created.card, settings}
  }

  it("derives the normalized first line while opening the untouched rich content in the existing editor", async () => {
    const content = "# Ship **promo** codes\n\nBody details\n```js\nconst x = 1\n```\n![Diagram](file:diagram)"
    const task = makeTask({content})
    useTasksStore().tasks = [task]
    const {card, settings} = await setup(task)

    expect(card.title.value).toBe("Ship promo codes")

    await card.openCard()
    await flushPromises()

    const editor = useTaskEditorStore()
    expect(editor.editingTaskId).toBe("task-1")
    expect(editor.draft?.content).toBe(content)

    editor.patch({content: `${content}\nUnsaved edit`})
    settings.updateSettings({appearance: makeAppearance({taskView: "regular"})})
    await nextTick()
    settings.updateSettings({appearance: makeAppearance({taskView: "compact"})})
    await nextTick()

    expect(editor.draft?.content).toBe(`${content}\nUnsaved edit`)
    expect(editor.isDirty).toBe(true)
    expect(useTasksStore().tasks[0].content).toBe(content)
    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
  })

  it.each(["", "\n\n", "![](file:image)\nLater body", "```\nLater code", "# ** **"])(
    "gives an empty normalized summary an explicit fallback title for %s",
    async (content) => {
      const {card} = await setup(makeTask({content}))
      expect(card.title.value).toBe("Untitled task")
    },
  )

  it("exposes resolved tags, all task metrics, and copy and status menu actions", async () => {
    const tags = ["alpha", "beta", "gamma", "delta"].map((name) => makeTag(name))
    useTagsStore().tags = tags
    useFilterStore().setFrame("milestone")
    useTaskCommentsStore().commentCounts = {"task-1": 12}
    useSubtasksStore().subtaskCounts = {"task-1": {done: 1, total: 2}}
    const task = makeTask({
      tags,
      scheduled: {date: "2026-01-01", time: "09:00", timezone: "UTC"},
      spentTime: 2700,
      estimatedTime: 7200,
      priority: "high",
    })
    useTasksStore().tasks = [task, makeTask({id: "task-2"})]
    useTaskRelationsStore().relations = [makeRelation("task-1", "task-2")]

    const {card} = await setup(task)

    expect(card.tags.value.map((tag) => tag.name)).toEqual(["alpha", "beta", "delta", "gamma"])
    expect(card.footerDayLabel.value).toBe(toDateLabel("2026-01-01", {short: true}))
    expect(card.timePair.value).toEqual({spent: "45m", estimate: "2h", hasSpent: true})
    expect(card.subtaskCount.value).toEqual({done: 1, total: 2})
    expect(card.commentCount.value).toBe(12)
    expect(card.commentLabel.value).toBe("12 comments")
    expect(card.hasRelation.value).toBe(true)
    expect(card.hasPriority.value).toBe(true)
    expect(card.hasFooter.value).toBe(true)
    expect(findMenuItem(card.menuItems.value, "status")).toBeDefined()
    const copyMenu = findMenuItem(card.menuItems.value, "copy")
    expect(Array.isArray(copyMenu?.children) ? copyMenu.children.map((item) => item.label) : []).toEqual(["Copy Task ID", "Copy Task"])
  })
})

describe("useTaskCard — Copy menu", () => {
  const clipboard = stubClipboard()
  let scope: EffectScope | null = null

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
    vi.restoreAllMocks()
  })

  it("offers Copy Task ID and Copy Task and copies raw YAML with ordered subtasks [task-copy#yaml-structure]", async () => {
    const bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi
        .fn()
        .mockResolvedValue([
          makeSubtask({id: "sub-b", taskId: "task-1", content: "Second", done: true, orderKey: "b"}),
          makeSubtask({id: "sub-a", taskId: "task-1", content: "First", done: false, orderKey: "a"}),
        ]),
    })
    const created = createCardVM(makeTask({id: "task-1", content: "# Ship\n\nBody"}))
    scope = created.scope

    const copyMenu = findMenuItem(created.card.menuItems.value, "copy")
    expect(Array.isArray(copyMenu?.children) ? copyMenu.children.map((item) => item.label) : []).toEqual(["Copy Task ID", "Copy Task"])

    await created.card.selectMenuAction("copy-task")

    expect(clipboard.read()).toBe(
      "version: 1\nid: task-1\ncontent: |-\n  # Ship\n\n  Body\nsubtasks:\n  - id: sub-a\n    done: false\n    content: First\n  - id: sub-b\n    done: true\n    content: Second\n",
    )
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "success", message: "Task copied to clipboard"})
  })

  it("blocks copying from the card menu when the same task has unsaved panel edits while still copying another card [task-copy#blocks-unsaved-draft]", async () => {
    const bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
    })
    const openTask = makeTask({id: "task-1", content: "Open task"})
    const otherTask = makeTask({id: "task-2", content: "Other task"})
    useTasksStore().tasks = [openTask, otherTask]

    const taskEditorStore = useTaskEditorStore()
    await taskEditorStore.open("task-1")
    taskEditorStore.patch({priority: "urgent"})

    const openCard = createCardVM(openTask)
    scope = openCard.scope
    await openCard.card.selectMenuAction("copy-task")

    expect(clipboard.read()).toBeNull()
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "info", message: "Save changes before copying task"})

    openCard.scope.stop()
    bridge["toast:publish"].mockClear()

    const otherCard = createCardVM(otherTask)
    scope = otherCard.scope
    await otherCard.card.selectMenuAction("copy-task")

    expect(clipboard.read()).toBe("version: 1\nid: task-2\ncontent: Other task\nsubtasks: []\n")
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "success", message: "Task copied to clipboard"})
  })
})

describe("useTaskCard — Status menu", () => {
  let scope: EffectScope | null = null
  let bridge: ReturnType<typeof mockBridgeIPC>

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "tasks:update": vi.fn().mockResolvedValue({}),
      "tasks:move-by-order": vi.fn().mockResolvedValue({}),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    scope?.stop()
    scope = null
  })

  async function setupStatus(task: Task, boardMode?: BoardMode) {
    const settings = useSettingsStore()
    await flushPromises()
    if (boardMode) settings.updateSettings({appearance: makeAppearance({boardMode})})

    const tasks = useTasksStore()
    tasks.tasks = [task]
    tasks.activeDay = "2030-01-02"

    const created = createCardVM(task)
    scope = created.scope
    return {card: created.card, tasks, settings}
  }

  it("exposes normal-mode status options and active status matching the editor [menus#card-status-matches-editor]", async () => {
    const {card} = await setupStatus(makeTask({status: "in_progress"}))

    expect(card.statusOptions.value.map((option) => ({label: option.label, selected: option.status === card.activeStatus.value}))).toEqual([
      {label: "Backlog", selected: false},
      {label: "To Do", selected: false},
      {label: "In Progress", selected: true},
      {label: "Done", selected: false},
      {label: "Cancelled", selected: false},
    ])
  })

  it("filters status options by boardMode and tracks the grouped active status in normal mode [menus#card-status-matches-editor]", async () => {
    const {card, settings} = await setupStatus(makeTask({status: "ready_for_agent"}), "normal")

    expect(card.statusOptions.value.map((option) => ({label: option.label, selected: option.status === card.activeStatus.value}))).toEqual([
      {label: "Backlog", selected: true},
      {label: "To Do", selected: false},
      {label: "In Progress", selected: false},
      {label: "Done", selected: false},
      {label: "Cancelled", selected: false},
    ])

    settings.updateSettings({appearance: makeAppearance({boardMode: "agents"})})

    expect(card.statusOptions.value.map((option) => ({label: option.label, selected: option.status === card.activeStatus.value}))).toEqual([
      {label: "Backlog", selected: false},
      {label: "To Do", selected: false},
      {label: "Ready for Agent", selected: true},
      {label: "In Progress", selected: false},
      {label: "Ready to Merge", selected: false},
      {label: "Done", selected: false},
      {label: "Cancelled", selected: false},
    ])
  })

  it("updates an undated task status including Ready to Merge in agents mode [menus#card-status-matches-editor]", async () => {
    const task = makeTask({status: "ready_for_agent", scheduled: null})
    const {card, tasks} = await setupStatus(task, "agents")

    await card.taskModel.changeStatus("ready_to_merge")

    expect(tasks.findTaskById(task.id)).toMatchObject({status: "ready_to_merge", scheduled: {date: "2030-01-02"}})
  })

  it("updates a scheduled task status in normal mode [menus#card-status-matches-editor]", async () => {
    const task = makeTask({status: "in_progress"})
    const {card, tasks} = await setupStatus(task, "normal")

    await card.taskModel.changeStatus("done")

    expect(tasks.findTaskById(task.id)).toMatchObject({status: "done"})
  })

  it("does not update storage when selecting the currently active status [menus#card-status-matches-editor]", async () => {
    const task = makeTask({status: "in_progress", updatedAt: "2026-01-01T00:00:00.000Z"})
    const {card, tasks} = await setupStatus(task, "normal")

    await card.taskModel.changeStatus("in_progress")

    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
    expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    expect(tasks.findTaskById(task.id)).toMatchObject({status: "in_progress", updatedAt: "2026-01-01T00:00:00.000Z"})
  })
})
