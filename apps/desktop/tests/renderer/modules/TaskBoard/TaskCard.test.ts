// @vitest-environment happy-dom
// @ts-nocheck
import {nextTick} from "vue"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {toDateLabel} from "@daily/std"

import {flushPromises, mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {stubClipboard} from "../../../helpers/clipboard"
import {installFakeResizeObserver, stubLayout} from "../../../helpers/resizeObserver"
import {makeSubtask} from "../../../helpers/taskFixtures"

const {deliverResize} = installFakeResizeObserver()

function makeTask(overrides = {}) {
  return {
    id: "task-1",
    branchId: "main",
    milestoneId: null,
    status: "in_progress",
    content: "task",
    minimized: false,
    priority: "none",
    orderIndex: 1024,
    scheduled: {date: "2026-01-01", time: "09:00", timezone: "UTC"},
    estimatedTime: 0,
    spentTime: 0,
    tags: [],
    attachments: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}

function makeMilestone(overrides = {}) {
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

describe("TaskCard — the footer numbers", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  async function setup(task, counts = {}) {
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {useTaskCommentsStore} = await import("../../../../src/renderer/src/stores/task-comments")

    useTaskCommentsStore().commentCounts = counts

    wrapper = mount(TaskCard, {props: {task}, global: {directives: {tooltip: {}}}})
    await nextTick()
    return wrapper
  }

  function footer() {
    return wrapper.find(".min-h-5")
  }

  function footerText() {
    return footer().exists() ? footer().text().replace(/\s+/g, " ").trim() : null
  }

  it("counts_a_tasks_comments_even_when_it_carries_no_estimate", async () => {
    await setup(makeTask(), {"task-1": 3})

    expect(wrapper.find('use[href="#message"]').exists()).toBe(true)
    expect(footerText()).toBe("3")
  })

  it("shows_done_over_total_of_the_subtasks_on_a_footer_of_its_own_even_with_nothing_else_to_count", async () => {
    await setup(makeTask())
    const {useSubtasksStore} = await import("../../../../src/renderer/src/stores/subtasks")

    expect(wrapper.find('use[href="#list-checks"]').exists()).toBe(false)

    useSubtasksStore().subtaskCounts = {"task-1": {done: 1, total: 3}}
    await nextTick()

    expect(wrapper.find('use[href="#list-checks"]').exists()).toBe(true)
    expect(footerText()).toBe("1/3")
  })

  it("pairs_the_time_spent_with_the_estimate_under_one_stopwatch", async () => {
    await setup(makeTask({estimatedTime: 7200, spentTime: 2700}), {"task-1": 2})

    expect(
      footer()
        .findAll("use")
        .map((icon) => icon.attributes("href")),
    ).toEqual(["#stopwatch", "#message"])
    expect(footerText()).toBe("45m / 2h2")
  })

  it("dashes_the_side_of_the_pair_that_has_no_value", async () => {
    await setup(makeTask({estimatedTime: 7200}))
    expect(footerText()).toBe("– / 2h")
    wrapper.unmount()

    await setup(makeTask({spentTime: 4800}))
    expect(footerText()).toBe("1h 20m / –")
  })

  it("offers_the_time_spent_action_on_a_task_with_no_estimate", async () => {
    await setup(makeTask())

    const items = wrapper.findComponent({name: "BaseContextMenu"}).props("items")
    const timeSpent = items.find((item) => item.value === "time-spent")
    expect(timeSpent).toBeDefined()
    expect(timeSpent.disabled).toBeFalsy()
  })

  it("leads_the_numbers_with_the_day_in_the_milestone_frame_only", async () => {
    const {useFilterStore} = await import("../../../../src/renderer/src/stores/filter")
    useFilterStore().setFrame("milestone")

    await setup(makeTask({estimatedTime: 3600}))

    expect(
      footer()
        .findAll("use")
        .map((icon) => icon.attributes("href")),
    ).toEqual(["#calendar", "#stopwatch"])
    expect(footerText()).toContain(toDateLabel("2026-01-01", {short: true}))
    wrapper.unmount()

    useFilterStore().setFrame("days")
    await setup(makeTask({estimatedTime: 3600}))
    expect(
      footer()
        .findAll("use")
        .map((icon) => icon.attributes("href")),
    ).toEqual(["#stopwatch"])
  })

  it("draws_a_footer_for_a_task_whose_only_content_is_a_relation", async () => {
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {useTaskRelationsStore} = await import("../../../../src/renderer/src/stores/task-relations")
    const blocker = makeTask({id: "task-1"})
    useTasksStore().tasks = [blocker, makeTask({id: "task-2"})]
    useTaskRelationsStore().relations = [{id: "r1", blockerId: "task-1", blockedId: "task-2"}]

    await setup(blocker)

    expect(
      footer()
        .findAll("use")
        .map((icon) => icon.attributes("href")),
    ).toEqual(["#ban"])
    expect(footerText()).toBe("1")
  })

  it("draws_a_footer_with_only_the_priority_icon_for_a_task_that_has_a_priority_and_nothing_else", async () => {
    await setup(makeTask({priority: "high"}))

    expect(footer().exists()).toBe(true)
    expect(footer().find('use[href="#priority-high"]').exists()).toBe(true)
  })

  it("keeps_the_priority_icon_as_the_rightmost_footer_element_after_the_numbers", async () => {
    await setup(makeTask({priority: "high", estimatedTime: 3600}))

    const icon = footer().find('use[href="#priority-high"]').element.closest("svg")
    expect(footer().element.lastElementChild).toBe(icon)
    expect(footerText()).toContain("– / 1h")
  })

  it("draws_no_priority_icon_when_the_priority_is_none", async () => {
    await setup(makeTask({priority: "none"}), {"task-1": 2})

    expect(wrapper.find('use[href^="#priority-"]').exists()).toBe(false)
  })

  it("draws_no_footer_for_a_task_with_neither_tags_nor_numbers", async () => {
    await setup(makeTask(), {"another-task": 5})

    expect(wrapper.find('use[href="#message"]').exists()).toBe(false)
    expect(footerText()).toBeNull()
  })
})

describe("TaskCard — the crumb", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  async function setup(task, {isAllProjects = false, selectedIds = ["main"], milestone = null} = {}) {
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {useSettingsStore} = await import("../../../../src/renderer/src/stores/settings")
    const {useBranchesStore} = await import("../../../../src/renderer/src/stores/branches")
    const {useMilestonesStore} = await import("../../../../src/renderer/src/stores/milestones")

    const settingsStore = useSettingsStore()
    await new Promise((resolve) => setTimeout(resolve, 20))
    settingsStore.settings = {branch: {activeId: "main", isAllProjects, selectedIds}, layout: {sectionsCollapsed: {}}}
    useBranchesStore().branches = [
      {id: "main", name: "Main"},
      {id: "leki", name: "Leki"},
    ]
    useMilestonesStore().milestones = milestone ? [milestone] : []

    wrapper = mount(TaskCard, {props: {task}, global: {directives: {tooltip: {}}}})
    await nextTick()
  }

  function crumb() {
    return wrapper.find(".h-4.text-xs")
  }

  it("reads_project_then_milestone_in_all_projects_mode", async () => {
    await setup(makeTask({branchId: "leki", milestoneId: "milestone-1"}), {isAllProjects: true, milestone: makeMilestone({branchId: "leki"})})

    expect(
      crumb()
        .findAll("use")
        .map((icon) => icon.attributes("href")),
    ).toEqual(["#project", "#chevron-right"])
    expect(crumb().find("span.truncate").text()).toBe("Leki")
    expect(crumb().text()).toBe("LekiLaunch")
    expect(crumb().find("svg path").exists()).toBe(true)
  })

  it("reads_project_in_a_several_project_set [project-menu#several-as-all]", async () => {
    await setup(makeTask({branchId: "leki"}), {selectedIds: ["main", "leki"]})

    expect(crumb().text()).toBe("Leki")
  })

  it("shows and reactively refreshes the saved project emoji in the crumb", async () => {
    await setup(makeTask({branchId: "leki"}), {isAllProjects: true})
    const {useBranchesStore} = await import("../../../../src/renderer/src/stores/branches")
    useBranchesStore().branches.find((project) => project.id === "leki").emoji = "🚀"
    await nextTick()
    expect(crumb().text()).toContain("🚀")
    expect(crumb().find('use[href="#project"]').exists()).toBe(false)
    useBranchesStore().branches.find((project) => project.id === "leki").emoji = null
    await nextTick()
    expect(crumb().find('use[href="#project"]').exists()).toBe(true)
  })

  it("shows_only_the_milestone_inside_one_project", async () => {
    await setup(makeTask({branchId: "leki", milestoneId: "milestone-1"}), {milestone: makeMilestone({branchId: "leki"})})

    expect(crumb().text()).toBe("Launch")
    expect(crumb().find('use[href="#project"]').exists()).toBe(false)
  })

  it("shows_only_the_project_when_the_task_has_no_milestone", async () => {
    await setup(makeTask({branchId: "leki"}), {isAllProjects: true})

    expect(crumb().text()).toBe("Leki")
  })

  it("draws_no_crumb_without_a_project_or_a_milestone", async () => {
    await setup(makeTask())

    expect(crumb().exists()).toBe(false)
  })

  it("draws_no_project_crumb_for_a_task_in_main_in_all_projects_mode", async () => {
    await setup(makeTask(), {isAllProjects: true})

    expect(crumb().exists()).toBe(false)
  })

  it("paints_an_overdue_milestone_in_the_error_colour", async () => {
    await setup(makeTask({milestoneId: "milestone-1"}), {milestone: makeMilestone({targetDate: "2020-01-01"})})

    expect(crumb().find(".text-error").exists()).toBe(true)
  })
})

describe("TaskCard — the status border", () => {
  let wrapper = null

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("draws_the_status_in_the_border_with_no_badge", async () => {
    mockBridgeIPC()
    setActivePinia(createPinia())
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")

    for (const status of ["in_progress", "backlog", "done", "cancelled"]) {
      const card = mount(TaskCard, {props: {task: makeTask({status})}, global: {directives: {tooltip: {}}}})
      expect(card.find("use").exists()).toBe(false)
      card.unmount()
    }
  })
})

describe("TaskCard — its shape on the board", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("is always the board's card height, with the crumb first and the text filling the rest, never clamped by its content", async () => {
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {BOARD_CARD_HEIGHT} = await import("../../../../src/renderer/src/constants/ui")
    const {useMilestonesStore} = await import("../../../../src/renderer/src/stores/milestones")
    const {useSettingsStore} = await import("../../../../src/renderer/src/stores/settings")

    useSettingsStore().settings = {branch: {activeId: "main"}}
    useMilestonesStore().milestones = [makeMilestone()]
    const content = Array.from({length: 40}, (_, index) => `line ${index + 1}`).join("\n")

    wrapper = mount(TaskCard, {
      props: {task: makeTask({milestoneId: "milestone-1", content})},
      attachTo: document.body,
      global: {directives: {tooltip: {}}},
    })
    await nextTick()

    const card = wrapper.element.querySelector("#task-1")
    expect(card.style.height).toBe(`${BOARD_CARD_HEIGHT}px`)

    const markdown = card.querySelector(".markdown-view")
    const text = markdown.parentElement
    const column = text.parentElement
    const crumb = card.querySelector(".h-4.text-xs")
    expect(crumb.textContent).toContain("Launch")
    expect(Array.from(column.children)).toEqual([crumb, text])
    expect(Array.from(column.classList)).toEqual(expect.arrayContaining(["flex", "flex-col", "h-full"]))
    expect(Array.from(text.classList)).toEqual(expect.arrayContaining(["flex-1", "min-h-0", "overflow-hidden"]))

    const contentEl = markdown.querySelector(".markdown-preview-content")
    stubLayout(contentEl, {scrollHeight: 900})
    deliverResize(contentEl)
    await nextTick()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await nextTick()

    expect(markdown.classList.contains("is-minimized")).toBe(false)
  })
})

describe("TaskCard — the tags slot", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("keeps_the_tags_panel_bottom_left_of_the_footer_before_the_numbers", async () => {
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {default: TagLine} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/{fragments}/TagLine.vue")
    const {useTagsStore} = await import("../../../../src/renderer/src/stores/tags")

    useTagsStore().tags = [{id: "tag-1", name: "work", color: "#000", branchId: "main"}]
    wrapper = mount(TaskCard, {
      props: {task: makeTask({estimatedTime: 3600, tags: [{id: "tag-1", name: "work", color: "#000", branchId: "main"}]})},
      global: {directives: {tooltip: {}}},
    })
    await nextTick()

    const footer = wrapper.find(".min-h-5")
    const panel = footer.findComponent(TagLine)
    expect(panel.text()).toContain("#work")
    expect(footer.element.firstElementChild).toBe(panel.element)
    expect(footer.text()).toContain("– / 1h")
  })

  it("draws_the_footer_for_a_task_with_tags_alone", async () => {
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    const {useTagsStore} = await import("../../../../src/renderer/src/stores/tags")

    useTagsStore().tags = [{id: "tag-1", name: "work", color: "#000", branchId: "main"}]
    wrapper = mount(TaskCard, {
      props: {task: makeTask({tags: [{id: "tag-1", name: "work", color: "#000", branchId: "main"}]})},
      global: {directives: {tooltip: {}}},
    })
    await nextTick()

    expect(wrapper.find(".min-h-5").exists()).toBe(true)
  })
})

describe("TaskCard — the relation chip", () => {
  let wrapper = null

  beforeEach(() => {
    mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it("shows_the_icon_and_the_count_only_with_the_full_text_in_the_tooltip", async () => {
    const {default: RelationChip} =
      await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/{fragments}/RelationChip.vue")
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {useTaskRelationsStore} = await import("../../../../src/renderer/src/stores/task-relations")

    useTasksStore().tasks = [makeTask({id: "A"}), makeTask({id: "B"}), makeTask({id: "C"})]
    useTaskRelationsStore().relations = [
      {blockerId: "B", blockedId: "A"},
      {blockerId: "C", blockedId: "A"},
    ]

    const tips = []
    wrapper = mount(RelationChip, {
      props: {taskId: "A"},
      global: {directives: {tooltip: {mounted: (_el, binding) => tips.push(binding.value)}}},
    })

    expect(wrapper.find('use[href="#alert-triangle"]').exists()).toBe(true)
    expect(wrapper.text()).toBe("2")
    expect(tips).toEqual(["Blocked by 2"])
  })
})

describe("TaskCard — compact presentation", () => {
  let wrapper = null
  let bridge

  beforeEach(() => {
    bridge = mockBridgeIPC()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.restoreAllMocks()
  })

  async function setup(task, fontSize = "normal") {
    const {useSettingsStore} = await import("../../../../src/renderer/src/stores/settings")
    const settings = useSettingsStore()
    await flushPromises()
    settings.settings = {appearance: {taskView: "compact"}, typography: {fontSize}, branch: {activeId: "main"}}
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    wrapper = mount(TaskCard, {props: {task}, global: {directives: {tooltip: {}}}})
    await nextTick()
    return settings
  }

  it.each([
    ["small", 93.6],
    ["normal", 108],
    ["large", 122.4],
  ])("scales compact space at %s while returning to the original regular height", async (fontSize, height) => {
    const settings = await setup(makeTask(), fontSize)
    expect(Number.parseFloat(wrapper.get("#task-1").element.style.height)).toBeCloseTo(height)
    settings.settings.appearance.taskView = "regular"
    await nextTick()
    expect(wrapper.get("#task-1").element.style.height).toBe("200px")
  })

  it("shows the normalized first line while opening the untouched rich content in the existing editor", async () => {
    const content = "# Ship **promo** codes\n\nBody details\n```js\nconst x = 1\n```\n![Diagram](file:diagram)"
    const task = makeTask({content})
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {useTaskEditorStore} = await import("../../../../src/renderer/src/stores/task-editor")
    useTasksStore().tasks = [task]
    const settings = await setup(task)
    expect(wrapper.get("#task-1").text()).toBe("Ship promo codes")
    await wrapper.get("#task-1").trigger("click")
    await flushPromises()
    expect(useTaskEditorStore().editingTaskId).toBe("task-1")
    expect(useTaskEditorStore().draft.content).toBe(content)
    useTaskEditorStore().patch({content: content + "\nUnsaved edit"})
    settings.settings.appearance.taskView = "regular"
    await nextTick()
    settings.settings.appearance.taskView = "compact"
    await nextTick()
    expect(useTaskEditorStore().draft.content).toBe(content + "\nUnsaved edit")
    expect(useTaskEditorStore().isDirty).toBe(true)
    expect(useTasksStore().tasks[0].content).toBe(content)
    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
  })

  it.each(["", "\n\n", "![](file:image)\nLater body", "```\nLater code", "# ** **"])(
    "gives an empty normalized summary an explicit title for %s",
    async (content) => {
      await setup(makeTask({content}))
      expect(wrapper.get("#task-1").text()).toBe("Untitled task")
    },
  )

  it("keeps compact tags on their own row and all task information on the next row", async () => {
    const {useTagsStore} = await import("../../../../src/renderer/src/stores/tags")
    const {useFilterStore} = await import("../../../../src/renderer/src/stores/filter")
    const {useTaskCommentsStore} = await import("../../../../src/renderer/src/stores/task-comments")
    const {useTaskRelationsStore} = await import("../../../../src/renderer/src/stores/task-relations")
    const {useSubtasksStore} = await import("../../../../src/renderer/src/stores/subtasks")
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const tags = ["alpha", "beta", "gamma", "delta"].map((name) => ({id: name, name, color: "#123456", branchId: "main"}))
    useTagsStore().tags = tags
    useFilterStore().setFrame("milestone")
    useTaskCommentsStore().commentCounts = {"task-1": 12}
    useSubtasksStore().subtaskCounts = {"task-1": {done: 1, total: 2}}
    useTasksStore().tasks = [makeTask(), makeTask({id: "task-2"})]
    useTaskRelationsStore().relations = [{blockerId: "task-1", blockedId: "task-2"}]
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function () {
      return this.classList.contains("overflow-hidden") ? 100 : 40
    })
    await setup(makeTask({tags, spentTime: 2700, estimatedTime: 7200, priority: "high"}))
    const time = wrapper.get('use[href="#stopwatch"]').element.closest(".min-h-5")
    const comments = wrapper.get('use[href="#message"]').element.closest(".min-h-5")
    expect(time).toBe(comments)
    const tagRow = wrapper.get(".board-card-tags").element
    expect(tagRow.textContent).toContain("+3")
    expect(tagRow.nextElementSibling).toBe(time)
    expect(tagRow.querySelector("svg")).toBeNull()
    expect(time.textContent).not.toContain("#alpha")
    expect(time.textContent).toContain("45m")
    expect(time.textContent).toContain("2h")
    expect(time.querySelector('use[href="#priority-high"]')).not.toBeNull()
    expect(comments.textContent).toContain("12")
    expect(comments.querySelector('use[href="#calendar"]')).not.toBeNull()
    expect(comments.querySelector('use[href="#ban"]')).not.toBeNull()
    expect(comments.textContent).toContain("1/2")
    const menu = wrapper.findComponent({name: "BaseContextMenu"})
    expect(
      menu
        .props("items")
        .find((item) => item.value === "copy")
        .children.map((item) => item.value),
    ).toEqual(["copy-id", "copy-task"])
    expect(menu.props("items").map((item) => item.value)).toContain("status")
  })
})

describe("TaskCard — Copy menu", () => {
  const clipboard = stubClipboard()

  let wrapper = null

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.restoreAllMocks()
  })

  it("offers Copy Task ID and Copy Task instead of Copy Task Content and copies raw YAML with ordered subtasks [task-copy#yaml-structure]", async () => {
    const bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi
        .fn()
        .mockResolvedValue([
          makeSubtask({id: "sub-b", taskId: "task-1", content: "Second", done: true, orderKey: "b"}),
          makeSubtask({id: "sub-a", taskId: "task-1", content: "First", done: false, orderKey: "a"}),
        ]),
    })
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")
    wrapper = mount(TaskCard, {
      props: {task: makeTask({id: "task-1", content: "# Ship\n\nBody"})},
      global: {directives: {tooltip: {}}},
    })
    await nextTick()

    const menu = wrapper.findComponent({name: "BaseContextMenu"})
    const copyMenu = menu.props("items").find((item) => item.value === "copy")
    expect(copyMenu.children.map(({value, label}) => ({value, label}))).toEqual([
      {value: "copy-id", label: "Copy Task ID"},
      {value: "copy-task", label: "Copy Task"},
    ])

    const copyTaskItem = copyMenu.children.find((item) => item.value === "copy-task")
    menu.vm.$emit("select", {item: copyTaskItem, parent: {item: copyMenu}})
    await flushPromises()

    expect(clipboard.read()).toBe(
      "version: 1\nid: task-1\ncontent: |-\n  # Ship\n\n  Body\nsubtasks:\n  - id: sub-a\n    done: false\n    content: First\n  - id: sub-b\n    done: true\n    content: Second\n",
    )
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "success", message: "Task copied to clipboard"})
  })

  it("blocks copying from the card menu when the same task has unsaved panel edits while still copying another card [task-copy#blocks-unsaved-draft]", async () => {
    const bridge = mockBridgeIPC({
      "subtasks:get-by-task": vi.fn().mockResolvedValue([]),
    })
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {useTaskEditorStore} = await import("../../../../src/renderer/src/stores/task-editor")
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")

    const openTask = makeTask({id: "task-1", content: "Open task"})
    const otherTask = makeTask({id: "task-2", content: "Other task"})
    useTasksStore().tasks = [openTask, otherTask]

    const taskEditorStore = useTaskEditorStore()
    await taskEditorStore.open("task-1")
    taskEditorStore.patch({priority: "urgent"})

    wrapper = mount(TaskCard, {props: {task: openTask}, global: {directives: {tooltip: {}}}})
    await nextTick()

    let menu = wrapper.findComponent({name: "BaseContextMenu"})
    let copyMenu = menu.props("items").find((item) => item.value === "copy")
    menu.vm.$emit("select", {item: copyMenu.children.find((item) => item.value === "copy-task"), parent: {item: copyMenu}})
    await flushPromises()

    expect(clipboard.read()).toBeNull()
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "info", message: "Save changes before copying task"})

    wrapper.unmount()
    bridge["toast:publish"].mockClear()

    wrapper = mount(TaskCard, {props: {task: otherTask}, global: {directives: {tooltip: {}}}})
    await nextTick()

    menu = wrapper.findComponent({name: "BaseContextMenu"})
    copyMenu = menu.props("items").find((item) => item.value === "copy")
    menu.vm.$emit("select", {item: copyMenu.children.find((item) => item.value === "copy-task"), parent: {item: copyMenu}})
    await flushPromises()

    expect(clipboard.read()).toBe("version: 1\nid: task-2\ncontent: Other task\nsubtasks: []\n")
    expect(bridge["toast:publish"]).toHaveBeenCalledExactlyOnceWith({type: "success", message: "Task copied to clipboard"})
  })
})

describe("TaskCard — Status menu", () => {
  let wrapper = null
  let propertyWrapper = null
  let bridge = null

  beforeEach(() => {
    bridge = mockBridgeIPC({
      "tasks:update": vi.fn().mockResolvedValue({}),
      "tasks:move-by-order": vi.fn().mockResolvedValue({}),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    propertyWrapper?.unmount()
    propertyWrapper = null
  })

  async function openStatusMenu(task, {boardMode} = {}) {
    const {useSettingsStore} = await import("../../../../src/renderer/src/stores/settings")
    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    const {default: TaskCard} = await import("../../../../src/renderer/src/ui/modules/TaskBoard/{fragments}/TaskCard/TaskCard.vue")

    const settings = useSettingsStore()
    await flushPromises()
    if (boardMode) settings.settings = {...settings.settings, appearance: {boardMode}}

    const tasks = useTasksStore()
    tasks.tasks = [task]
    tasks.activeDay = "2030-01-02"

    wrapper = mount(TaskCard, {props: {task}, attachTo: document.body, global: {directives: {tooltip: {}}}})
    await nextTick()

    await wrapper.get(`#${task.id}`).trigger("contextmenu", {clientX: 10, clientY: 10})
    await nextTick()

    const statusItem = document.body.querySelector('[data-menu-item="status"]')
    expect(statusItem).not.toBeNull()
    statusItem.dispatchEvent(new MouseEvent("mouseenter"))
    await nextTick()

    return {tasks, settings}
  }

  function statusComboboxRows() {
    return Array.from(document.body.querySelectorAll("[data-active]"))
  }

  it("renders StatusCombobox in the Status submenu with semantic colored icons matching StatusProperty and a gray checkmark without row highlight [menus#card-status-matches-editor]", async () => {
    const {TASK_COLUMNS} = await import("../../../../src/renderer/src/constants/ui")
    const {default: StatusCombobox} = await import("../../../../src/renderer/src/ui/common/(comboboxes)/StatusCombobox.vue")
    const {default: StatusProperty} =
      await import("../../../../src/renderer/src/ui/modules/RightPanel/{fragments}/Details/{fragments}/(properties)/StatusProperty.vue")

    const task = makeTask({status: "in_progress"})
    await openStatusMenu(task)

    const menu = wrapper.findComponent({name: "BaseContextMenu"})
    const statusMenu = menu.props("items").find((item) => item.value === "status")
    expect(statusMenu).toEqual({value: "status", label: "Status", icon: "circle-pulse", children: true})

    const cardCombobox = wrapper.findComponent(StatusCombobox)
    expect(cardCombobox.exists()).toBe(true)
    expect(document.body.querySelector('input[placeholder="Set status..."]')).not.toBeNull()

    propertyWrapper = mount(StatusProperty, {props: {task}, attachTo: document.body})
    await propertyWrapper.get("button").trigger("click")
    await nextTick()
    const propertyCombobox = propertyWrapper.getComponent(StatusCombobox)

    expect(cardCombobox.props("options")).toEqual(propertyCombobox.props("options"))
    expect(cardCombobox.props("status")).toBe(propertyCombobox.props("status"))

    const rows = cardCombobox.findAll("[data-active]")
    expect(rows.map((row) => row.text())).toEqual(["Backlog", "To Do", "In Progress", "Done", "Cancelled"])

    for (const row of rows) {
      const label = row.text()
      const column = TASK_COLUMNS.find((item) => item.label === label)
      const [statusIcon, checkIcon] = row.findAll("svg")

      expect(statusIcon.find("use").attributes("href")).toBe(`#${column.icon}`)
      for (const token of column.titleClass.split(" ")) expect(statusIcon.classes()).toContain(token)

      expect(row.find("span").classes()).toEqual(["flex-1", "truncate"])
      for (const highlight of ["bg-accent/10", "bg-error/10", "bg-info/10", "bg-success/10", "bg-warning/10", "bg-base-content/10"]) {
        expect(row.classes()).not.toContain(highlight)
      }

      if (column.status === "in_progress") {
        expect(checkIcon).toBeDefined()
        expect(checkIcon.find("use").attributes("href")).toBe("#check")
        expect(checkIcon.classes()).toContain("text-base-content/60")
      } else {
        expect(checkIcon).toBeUndefined()
      }
    }
  })

  it("filters status options by boardMode and tracks the grouped active status in normal mode [menus#card-status-matches-editor]", async () => {
    const {default: StatusCombobox} = await import("../../../../src/renderer/src/ui/common/(comboboxes)/StatusCombobox.vue")
    const {settings} = await openStatusMenu(makeTask({status: "ready_for_agent"}), {boardMode: "normal"})

    const combobox = wrapper.getComponent(StatusCombobox)
    expect(combobox.findAll("[data-active]").map((row) => row.text())).toEqual(["Backlog", "To Do", "In Progress", "Done", "Cancelled"])
    expect(
      combobox
        .findAll("[data-active]")
        .find((row) => row.find('use[href="#check"]').exists())
        ?.text(),
    ).toBe("Backlog")

    settings.settings = {...settings.settings, appearance: {boardMode: "agents"}}
    await nextTick()

    const agentRows = combobox.findAll("[data-active]")
    expect(agentRows.map((row) => row.text())).toEqual(["Backlog", "To Do", "Ready for Agent", "In Progress", "Ready to Merge", "Done", "Cancelled"])
    const readyForAgentRow = agentRows.find((row) => row.text() === "Ready for Agent")
    expect(readyForAgentRow.find('use[href="#check"]').exists()).toBe(true)
    expect(readyForAgentRow.find("svg").classes()).toContain("text-error")
    expect(
      agentRows
        .find((row) => row.text() === "Ready to Merge")
        .find("svg")
        .classes(),
    ).toContain("text-info")
  })

  it("updates the task status including Ready to Merge in agents mode and closes the context menu [menus#card-status-matches-editor]", async () => {
    const {default: StatusCombobox} = await import("../../../../src/renderer/src/ui/common/(comboboxes)/StatusCombobox.vue")
    const task = makeTask({status: "ready_for_agent", scheduled: null})
    const {tasks} = await openStatusMenu(task, {boardMode: "agents"})

    const readyToMergeRow = statusComboboxRows().find((row) => row.textContent?.trim() === "Ready to Merge")
    expect(readyToMergeRow).toBeDefined()
    readyToMergeRow.click()
    await flushPromises()

    expect(tasks.findTaskById(task.id)).toMatchObject({status: "ready_to_merge", scheduled: {date: "2030-01-02"}})
    expect(document.body.querySelector('[data-menu-item="status"]')).toBeNull()
    expect(wrapper.findComponent(StatusCombobox).exists()).toBe(false)
  })

  it("updates a scheduled task status in normal mode and closes the context menu [menus#card-status-matches-editor]", async () => {
    const {default: StatusCombobox} = await import("../../../../src/renderer/src/ui/common/(comboboxes)/StatusCombobox.vue")
    const task = makeTask({status: "in_progress"})
    const {tasks} = await openStatusMenu(task, {boardMode: "normal"})

    const doneRow = statusComboboxRows().find((row) => row.textContent?.trim() === "Done")
    expect(doneRow).toBeDefined()
    doneRow.click()
    await flushPromises()

    expect(tasks.findTaskById(task.id)).toMatchObject({status: "done"})
    expect(document.body.querySelector('[data-menu-item="status"]')).toBeNull()
    expect(wrapper.findComponent(StatusCombobox).exists()).toBe(false)
  })

  it("closes the context menu without changing status when clicking the currently checked status [menus#card-status-matches-editor]", async () => {
    const {default: StatusCombobox} = await import("../../../../src/renderer/src/ui/common/(comboboxes)/StatusCombobox.vue")
    const task = makeTask({status: "in_progress", updatedAt: "2026-01-01T00:00:00.000Z"})
    const {tasks} = await openStatusMenu(task, {boardMode: "normal"})

    const currentRow = statusComboboxRows().find((row) => row.querySelector('use[href="#check"]'))
    expect(currentRow?.textContent?.trim()).toBe("In Progress")
    currentRow.click()
    await flushPromises()

    expect(document.body.querySelector('[data-menu-item="status"]')).toBeNull()
    expect(wrapper.findComponent(StatusCombobox).exists()).toBe(false)
    expect(bridge["tasks:update"]).not.toHaveBeenCalled()
    expect(bridge["tasks:move-by-order"]).not.toHaveBeenCalled()
    expect(tasks.findTaskById(task.id)).toMatchObject({status: "in_progress", updatedAt: "2026-01-01T00:00:00.000Z"})
  })
})
