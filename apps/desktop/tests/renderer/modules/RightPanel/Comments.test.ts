// @vitest-environment happy-dom
// @ts-nocheck
import {Settings} from "luxon"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"

function makeTask(id, overrides = {}) {
  return {
    id,
    branchId: "main",
    milestoneId: null,
    status: "in_progress",
    content: "task",
    minimized: false,
    orderIndex: 1024,
    scheduled: "2026-01-01",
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

function makeComment(id, createdAt, overrides = {}) {
  return {
    id,
    taskId: "task-1",
    branchId: "main",
    content: `comment ${id}`,
    kind: "manual",
    provider: null,
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
    ...overrides,
  }
}

describe("Activity", () => {
  let wrapper = null
  let bridge = null
  let previousZone

  beforeEach(() => {
    previousZone = Settings.defaultZone
    Settings.defaultZone = "Asia/Vladivostok"
    vi.setSystemTime(new Date("2026-11-06T14:00:00.000Z"))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    nestedTarget.value = null
    bridge = null
    Settings.defaultZone = previousZone
    vi.useRealTimers()
  })

  async function setup(thread, overrides = {}) {
    const {history, ...handlers} = overrides
    bridge = mockBridgeIPC({
      "tasks:get-one": vi.fn(async (id) => makeTask(id)),
      "activity:get-by-task": vi.fn().mockResolvedValue(history ?? []),
      "comments:get-by-task": vi.fn().mockResolvedValue(thread),
      "comments:create": vi.fn().mockResolvedValue({}),
      "comments:update": vi.fn().mockResolvedValue({}),
      "comments:delete": vi.fn().mockResolvedValue({}),
      ...handlers,
    })

    const {useTaskEditorStore} = await import("../../../../src/renderer/src/stores/task-editor")
    await useTaskEditorStore().open("task-1")

    const {useTasksStore} = await import("../../../../src/renderer/src/stores/tasks")
    useTasksStore().tasks = [makeTask("task-1")]

    const {default: RightPanel} = await import("@/ui/modules/RightPanel")
    wrapper = mount(RightPanel, {
      attachTo: document.body,
      props: {width: 420},
      global: {directives: {tooltip: {}}, stubs: {Toolbar: true, Details: true, Editor: true, Subtasks: true}},
    })
    await flush()
  }

  async function flush() {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()
  }

  function rowTexts() {
    return wrapper.findAll(".group").map((row) => row.text())
  }

  function buttonWithIcon(name) {
    return wrapper.findAll("button").find((button) => button.find(`use[href="#${name}"]`).exists())
  }

  it.each(["Back", "Escape"])("keeps choices, scroll and focus after %s [activity#full-timeline]", async (exit) => {
    const content = "First paragraph\n\n**Complete comment**\n\n![Receipt](daily://file/receipt.png)"
    await setup([makeComment("new", "2026-01-02T10:00:00.000Z", {content}), makeComment("old", "2026-01-01T10:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-02T09:00:00.000Z"}],
    })
    const details = wrapper.get(".overflow-y-auto")
    const viewAll = details.findAll("button").find((button) => button.text() === "View all")
    await details.get('[aria-label="Newest first"]').trigger("click")
    await details.get("h3 button").trigger("click")
    details.element.scrollTop = 73
    await viewAll.trigger("click")
    await flush()

    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    const back = timeline.get('[aria-label="Back"]')
    expect(document.activeElement).toBe(back.element)
    expect(timeline.get("h3 button").attributes("aria-expanded")).toBe("false")
    expect(timeline.get('[aria-label="Newest first"]').attributes("aria-pressed")).toBe("false")
    expect(timeline.get(".history-row").text()).toContain("Created")
    expect(timeline.get("strong").text()).toBe("Complete comment")
    expect(timeline.get("img").attributes("src")).toBe("daily://file/receipt.png")
    expect(timeline.find("[data-comment-opener]").exists()).toBe(false)
    await timeline.get("strong").trigger("click")
    expect(timeline.exists()).toBe(true)

    await timeline.get("h3 button").trigger("click")
    await timeline.get('[aria-label="Only comments"]').trigger("click")
    await timeline.get('[aria-label="Newest first"]').trigger("click")
    expect(timeline.find(".history-row").exists()).toBe(false)
    expect(timeline.findAll(".comment-markdown").map((row) => row.text())).toEqual([expect.stringContaining("Complete comment"), "comment old"])

    if (exit === "Back") await back.trigger("click")
    else await back.trigger("keydown", {key: "Escape", code: "Escape"})
    await flush()
    expect(wrapper.find('section[aria-label="Activity timeline"]').exists()).toBe(false)
    expect(document.activeElement).toBe(viewAll.element)
    expect(details.element.scrollTop).toBe(73)
    expect(details.get('[aria-label="Only comments"]').attributes("aria-pressed")).toBe("true")
    expect(details.get('[aria-label="Newest first"]').attributes("aria-pressed")).toBe("true")
    expect(details.findAll("h3 button").map((button) => button.attributes("aria-expanded"))).toEqual(["true", "true"])
  })

  it("opens another task in details with all days expanded and default Activity choices [activity#full-timeline]", async () => {
    await setup([], {
      "comments:get-by-task": vi.fn(async (id) => [makeComment(id, "2026-01-01T10:00:00.000Z", {taskId: id})]),
    })
    await wrapper.get('[aria-label="Newest first"]').trigger("click")
    await wrapper.get('[aria-label="Only comments"]').trigger("click")
    await wrapper.get("h3 button").trigger("click")
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "View all")
      .trigger("click")
    const {useTaskEditorStore} = await import("@/stores/task-editor")
    await useTaskEditorStore().open("task-2")
    await flush()

    expect(wrapper.find('section[aria-label="Activity timeline"]').exists()).toBe(false)
    expect(wrapper.get("h3 button").attributes("aria-expanded")).toBe("true")
    expect(rowTexts()[0]).toContain("comment task-2")
    expect(wrapper.get('[aria-label="Newest first"]').attributes("aria-pressed")).toBe("true")
    expect(wrapper.get('[aria-label="Only comments"]').attributes("aria-pressed")).toBe("false")
  })

  it("keeps a late history response from the previous task out of the timeline [activity#full-timeline]", async () => {
    let finishPreviousHistory
    const previousHistory = new Promise((resolve) => {
      finishPreviousHistory = resolve
    })
    await setup([], {
      "activity:get-by-task": vi.fn(async (id) =>
        id === "task-1" ? previousHistory : [{id: "e2", taskId: id, type: "edited", createdAt: "2026-01-01T10:00:00.000Z"}],
      ),
    })
    const {useTaskEditorStore} = await import("@/stores/task-editor")
    const {useTasksStore} = await import("@/stores/tasks")
    useTasksStore().tasks.push(makeTask("task-2"))
    await useTaskEditorStore().open("task-2")
    await flush()
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "View all")
      .trigger("click")
    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    expect(timeline.get(".history-row").text()).toContain("Edited")

    finishPreviousHistory([{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-01T10:00:00.000Z"}])
    await flush()
    expect(timeline.get(".history-row").text()).toContain("Edited")
  })

  it("shows newest activity first by default", async () => {
    await setup([
      makeComment("old", "2026-01-01T09:00:00.000Z"),
      makeComment("middle", "2026-01-01T10:00:00.000Z"),
      makeComment("new", "2026-01-01T11:00:00.000Z"),
    ])

    expect(rowTexts().map((text) => text.replace(/\s+/g, " ").trim())).toEqual([
      expect.stringContaining("comment new"),
      expect.stringContaining("comment middle"),
      expect.stringContaining("comment old"),
    ])
  })

  it("hides and restores one day's comments and history without affecting another day", async () => {
    await setup([makeComment("latest", "2026-01-02T10:00:00.000Z"), makeComment("earlier", "2026-01-01T10:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-02T09:00:00.000Z"}],
    })

    function visibleEntries() {
      return wrapper
        .findAll(".comment-markdown, .history-row")
        .filter((row) => row.isVisible())
        .map((row) => row.text())
    }

    const day = wrapper.get("h3 button")
    const bothDays = [expect.stringContaining("comment latest"), expect.stringContaining("Created"), expect.stringContaining("comment earlier")]

    expect(day.attributes("aria-expanded")).toBe("true")
    expect(visibleEntries()).toEqual(bothDays)

    await day.trigger("click")
    expect(day.attributes("aria-expanded")).toBe("false")
    expect(visibleEntries()).toEqual([expect.stringContaining("comment earlier")])

    await day.trigger("click")
    expect(day.attributes("aria-expanded")).toBe("true")
    expect(visibleEntries()).toEqual(bothDays)
  })

  it("reverses days and entries while keeping the comments filter independent", async () => {
    await setup(
      [
        makeComment("old", "2026-01-01T09:00:00.000Z"),
        makeComment("middle", "2026-01-02T09:00:00.000Z"),
        makeComment("new", "2026-01-02T10:00:00.000Z"),
      ],
      {
        history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2025-12-31T09:00:00.000Z"}],
      },
    )

    const sortButton = buttonWithIcon("arrow-up-down")
    const sortControl = wrapper.findAllComponents({name: "BaseButton"}).find((button) => button.props("icon") === "arrow-up-down")
    expect(sortButton?.attributes("aria-pressed")).toBe("true")
    expect(sortControl.props("tooltip")).toBe("Oldest first")
    await sortButton.trigger("click")

    expect(sortButton.attributes("aria-pressed")).toBe("false")
    expect(sortControl.props("tooltip")).toBe("Newest first")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Dec 31, 2025", "Jan 1, 2026", "Jan 2, 2026"])
    expect(rowTexts()).toEqual([
      expect.stringContaining("comment old"),
      expect.stringContaining("comment middle"),
      expect.stringContaining("comment new"),
    ])

    await wrapper.find('[aria-label="Only comments"]').trigger("click")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2026", "Jan 2, 2026"])
    expect(sortButton.attributes("aria-pressed")).toBe("false")
    await sortButton.trigger("click")
    expect(sortButton.attributes("aria-pressed")).toBe("true")
    expect(sortControl.props("tooltip")).toBe("Oldest first")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 2, 2026", "Jan 1, 2026"])
    expect(rowTexts()).toEqual([
      expect.stringContaining("comment new"),
      expect.stringContaining("comment middle"),
      expect.stringContaining("comment old"),
    ])
    expect(wrapper.text()).not.toContain("Created")
  })

  it("groups the local midnight and year boundary and sorts timestamps by instant [activity#full-timeline]", async () => {
    await setup([
      makeComment("before", "2026-12-31T13:59:00.000Z"),
      makeComment("after", "2026-12-31T14:01:00.000Z"),
      makeComment("offset", "2027-01-01T04:00:00+14:00"),
    ])

    await wrapper
      .findAll("button")
      .find((button) => button.text() === "View all")
      .trigger("click")
    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    const groups = timeline.findAll("section[aria-labelledby]")
    expect(groups.map((group) => group.find("h3").text())).toEqual(["Jan 1, 2027", "Dec 31, 2026"])
    expect(groups[1].text()).toContain("comment before")
    expect(groups[1].text()).not.toContain("comment after")
    expect(groups[0].findAll(".comment-markdown").map((row) => row.text())).toEqual(["comment after", "comment offset"])
    await timeline.get('[aria-label="Newest first"]').trigger("click")
    expect(timeline.findAll(".comment-markdown").map((row) => row.text())).toEqual(["comment before", "comment offset", "comment after"])
  })

  it("labels nearby activity groups and scheduling changes by the local calendar day", async () => {
    const makeMoveEvent = (id, createdAt, fromDate, toDate) => ({id, taskId: "task-1", type: "moved", createdAt, fromDate, toDate})
    await setup(
      [
        makeComment("older", "2026-11-05T13:59:00.000Z"),
        makeComment("yesterday", "2026-11-06T13:59:00.000Z"),
        makeComment("tomorrow", "2026-11-07T14:01:00.000Z"),
        makeComment("later", "2026-11-08T14:01:00.000Z"),
      ],
      {
        history: [
          makeMoveEvent("nearby", "2026-11-06T14:01:00.000Z", "2026-11-06", "2026-11-07"),
          makeMoveEvent("ahead", "2026-11-06T14:02:00.000Z", "2026-11-08", "2026-11-09"),
        ],
      },
    )

    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Nov 9, 2026", "Tomorrow", "Today", "Yesterday", "Nov 5, 2026"])
    expect(wrapper.findAll(".history-row").map((row) => row.text().replace(/\s+/g, " "))).toEqual([
      expect.stringContaining("Tomorrow → Nov 9"),
      expect.stringContaining("Yesterday → Today"),
    ])
  })

  it("removes days without comments when Only comments hides their events", async () => {
    await setup([makeComment("c1", "2027-01-01T01:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-12-30T01:00:00.000Z"}],
    })

    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2027", "Dec 30, 2026"])
    await wrapper.find('[aria-label="Only comments"]').trigger("click")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2027"])
    expect(wrapper.text()).toContain("comment c1")
  })

  it("invites_the_first_note_instead_of_drawing_an_empty_list", async () => {
    await setup([])

    expect(wrapper.text()).toContain("No activity yet")
    expect(wrapper.find("textarea").attributes("placeholder")).toBe("Write a comment…")
  })

  it("mixes_history_into_the_feed_by_time_and_drops_it_under_only_comments", async () => {
    await setup([makeComment("c1", "2026-01-01T10:00:00.000Z")], {
      history: [
        {id: "e2", taskId: "task-1", type: "completed", createdAt: "2026-01-01T11:00:00.000Z"},
        {id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-01T09:00:00.000Z"},
      ],
    })

    const text = () => wrapper.text().replace(/\s+/g, " ")
    expect(text().indexOf("Completed")).toBeLessThan(text().indexOf("comment c1"))
    expect(text().indexOf("comment c1")).toBeLessThan(text().indexOf("Created"))

    await wrapper.find('[aria-label="Only comments"]').trigger("click")

    expect(text()).toContain("comment c1")
    expect(text()).not.toContain("Created")
    expect(text()).not.toContain("Completed")
  })

  it("keeps simultaneous category events in a stable sequence and hides them under Only comments", async () => {
    const createdAt = "2026-01-01T09:00:00.000Z"
    const makeEvent = (id, type, sequence) => ({id, taskId: "task-1", type, sequence, createdAt})
    await setup([makeComment("c2", createdAt), makeComment("c1", createdAt)], {
      history: [makeEvent("z", "edited", 2), makeEvent("b", "created", 1), makeEvent("a", "restored", 1)],
    })

    const text = () => wrapper.text().replace(/\s+/g, " ")
    expect(text().indexOf("Edited")).toBeLessThan(text().indexOf("Created"))
    expect(text().indexOf("Created")).toBeLessThan(text().indexOf("Restored"))
    expect(text().indexOf("Restored")).toBeLessThan(text().indexOf("comment c2"))
    expect(text().indexOf("comment c2")).toBeLessThan(text().indexOf("comment c1"))

    await wrapper.find('[aria-label="Newest first"]').trigger("click")
    expect(text().indexOf("comment c1")).toBeLessThan(text().indexOf("comment c2"))
    expect(text().indexOf("comment c2")).toBeLessThan(text().indexOf("Restored"))
    expect(text().indexOf("Restored")).toBeLessThan(text().indexOf("Created"))
    expect(text().indexOf("Created")).toBeLessThan(text().indexOf("Edited"))

    await wrapper.find('[aria-label="Only comments"]').trigger("click")
    expect(text()).toContain("comment c1")
    expect(text()).not.toContain("Restored")
    expect(text()).not.toContain("Created")
    expect(text()).not.toContain("Edited")
  })

  it("keeps each source and exact transition on its own row in mixed Activity when the order changes", async () => {
    const makeEvent = (id, createdAt, overrides = {}) => ({
      id,
      taskId: "task-1",
      branchId: "main",
      type: "edited",
      eventDate: "2026-01-01",
      createdAt,
      kind: "mcp",
      provider: "Codex",
      ...overrides,
    })
    const legacy = makeEvent("legacy", "2026-01-01T08:00:00.000Z", {type: "created"})
    Reflect.deleteProperty(legacy, "kind")
    Reflect.deleteProperty(legacy, "provider")

    await setup([makeComment("between", "2026-01-01T10:30:00.000Z")], {
      history: [
        legacy,
        makeEvent("first-codex", "2026-01-01T09:00:00.000Z"),
        makeEvent("manual", "2026-01-01T10:00:00.000Z", {
          type: "priority_changed",
          kind: "manual",
          provider: null,
          fromPriority: "none",
          toPriority: "urgent",
        }),
        makeEvent("returning-codex", "2026-01-01T11:00:00.000Z", {
          type: "status_changed",
          fromStatus: "ready_for_agent",
          toStatus: "ready_to_merge",
        }),
        makeEvent("assistant", "2026-01-01T12:00:00.000Z", {
          type: "moved",
          kind: "agent",
          provider: "daily_agent",
          fromDate: "2026-01-01",
          toDate: "2026-01-02",
        }),
        makeEvent("unknown", "2026-01-01T13:00:00.000Z", {
          type: "project_changed",
          provider: "Cursor",
          fromBranchId: "main",
          toBranchId: "project-1",
        }),
      ],
    })

    const historyRows = () =>
      wrapper.findAll(".history-row").map((row) => ({
        source: row.element.querySelector("[data-source]")?.getAttribute("data-source") ?? null,
        at: row.get("time").attributes("datetime"),
        text: row.text().replace(/\s+/g, " "),
      }))
    const newestFirst = [
      {source: "Cursor", at: "2026-01-01T13:00:00.000Z", text: expect.stringContaining("No project → project-1")},
      {source: "Daily Assistant", at: "2026-01-01T12:00:00.000Z", text: expect.stringContaining("Jan 1 → Jan 2")},
      {source: "Codex", at: "2026-01-01T11:00:00.000Z", text: expect.stringContaining("Ready for Agent → Ready to Merge")},
      {source: null, at: "2026-01-01T10:00:00.000Z", text: expect.stringContaining("No priority → Urgent")},
      {source: "Codex", at: "2026-01-01T09:00:00.000Z", text: expect.stringContaining("Edited")},
      {source: null, at: "2026-01-01T08:00:00.000Z", text: expect.stringContaining("Created")},
    ]

    expect(historyRows()).toEqual(newestFirst)
    expect(rowTexts()).toEqual([expect.stringContaining("comment between")])

    await wrapper.get('[aria-label="Newest first"]').trigger("click")
    expect(historyRows()).toEqual([...newestFirst].reverse())
  })

  it("identifies manual comments and the Daily Assistant through accessible source icons", async () => {
    await setup([
      makeComment("typed", "2026-01-01T09:00:00.000Z"),
      makeComment("from-agent", "2026-01-01T10:00:00.000Z", {kind: "agent", provider: "daily_agent"}),
    ])

    const [, typedRow] = rowTexts()

    expect(wrapper.findAll("[role=img][aria-label]").map((source) => source.attributes("aria-label"))).toEqual(["Daily Assistant", "Comment"])
    expect(wrapper.findAll("[data-source]").map((source) => source.attributes("data-source"))).toEqual(["Daily Assistant", "Comment"])
    expect(typedRow).not.toContain("Agent")
    expect(typedRow).not.toContain("MCP")
  })

  it("keeps real MCP provider names with known and fallback icons", async () => {
    await setup([
      makeComment("via-claude", "2026-01-01T09:00:00.000Z", {kind: "mcp", provider: "claude"}),
      makeComment("via-stranger", "2026-01-01T10:00:00.000Z", {kind: "mcp", provider: "some-new-client"}),
      makeComment("via-nobody", "2026-01-01T11:00:00.000Z", {kind: "mcp", provider: null}),
      makeComment("via-empty", "2026-01-01T12:00:00.000Z", {kind: "mcp", provider: "  "}),
    ])

    const [emptyRow, anonymousRow, strangerRow, claudeRow] = wrapper.findAll(".group")

    expect(claudeRow.find("[role=img]").attributes("aria-label")).toBe("claude")
    expect(claudeRow.find("use").attributes("href")).toBe("#claude")

    expect(strangerRow.find("[role=img]").attributes("aria-label")).toBe("some-new-client")
    expect(strangerRow.find("use").attributes("href")).toBe("#ai")

    expect(anonymousRow.find("[role=img]").attributes("aria-label")).toBe("MCP")
    expect(anonymousRow.find("use").attributes("href")).toBe("#ai")
    expect(emptyRow.find("[role=img]").attributes("aria-label")).toBe("MCP")
  })

  it("places a newly saved comment above existing activity", async () => {
    await setup([makeComment("existing", "2026-01-01T09:00:00.000Z")], {
      "comments:create": vi.fn(async (taskId, content) => ({
        comments: {upserted: [makeComment("written", "2026-01-01T12:00:00.000Z", {taskId, content})]},
      })),
    })

    await wrapper.find("textarea").setValue("  a note worth keeping  ")
    await buttonWithIcon("arrow-up").trigger("click")
    await flush()

    expect(bridge["comments:create"]).toHaveBeenCalledWith("task-1", "a note worth keeping")
    expect(rowTexts()).toEqual([expect.stringContaining("a note worth keeping"), expect.stringContaining("comment existing")])
  })

  it("sends_a_new_comment_on_cmd_enter", async () => {
    await setup([], {
      "comments:create": vi.fn(async (taskId, content) => ({
        comments: {upserted: [makeComment("written", "2026-01-01T12:00:00.000Z", {taskId, content})]},
      })),
    })

    await wrapper.find("textarea").setValue("sent from the keyboard")
    await wrapper.find("textarea").trigger("keydown", {key: "Enter", code: "Enter", metaKey: true})
    await flush()

    expect(bridge["comments:create"]).toHaveBeenCalledWith("task-1", "sent from the keyboard")
  })

  it("clears_the_composer_on_escape_without_sending", async () => {
    await setup([])

    await wrapper.find("textarea").setValue("half a thought")
    await wrapper.find("textarea").trigger("keydown", {key: "Escape", code: "Escape"})

    expect(wrapper.find("textarea").element.value).toBe("")
    expect(bridge["comments:create"]).not.toHaveBeenCalled()
  })

  it("shows a zero-padded local comment time with its full accessible timestamp while content focus reaches actions [activity#visible-time]", async () => {
    await setup([makeComment("c1", "2026-01-01T15:05:06.000Z")])
    const row = wrapper.find(".group")
    await row.find(".comment-markdown").trigger("click")

    expect(document.activeElement).toBe(row.element)
    expect(row.findAll("time").map((time) => time.attributes("datetime"))).toEqual(["2026-01-01T15:05:06.000Z"])
    expect(row.get("time").text()).toBe("01:05")
    expect(row.get("time").attributes("aria-label")).toBe("02 Jan 2026 01:05:06")
    expect(row.attributes("data-time")).toBeUndefined()
  })

  it("keeps a comment when its deletion is cancelled", async () => {
    await setup([makeComment("c1", "2026-01-01T09:00:00.000Z")])
    await wrapper.find("button[aria-label='Delete comment']").trigger("click")
    const cancel = Array.from(document.body.querySelectorAll("[data-popup] button")).find((button) => button.textContent?.trim() === "Cancel")
    cancel.dispatchEvent(new Event("click", {bubbles: true}))
    await flush()

    expect(wrapper.text()).toContain("comment c1")
    expect(bridge["comments:delete"]).not.toHaveBeenCalled()
  })

  it("takes_a_comment_out_of_the_thread_once_the_delete_is_confirmed", async () => {
    await setup([makeComment("c1", "2026-01-01T09:00:00.000Z")], {
      "comments:delete": vi.fn(async (id) => ({comments: {removed: [id]}})),
    })

    await buttonWithIcon("trash").trigger("click")
    await wrapper.vm.$nextTick()

    const confirm = Array.from(document.body.querySelectorAll("[data-popup] button")).find((button) => button.textContent?.trim() === "Delete")
    confirm.dispatchEvent(new Event("click", {bubbles: true}))
    await flush()

    expect(bridge["comments:delete"]).toHaveBeenCalledWith("c1")
    expect(wrapper.text()).toContain("No activity yet")
  })
})
