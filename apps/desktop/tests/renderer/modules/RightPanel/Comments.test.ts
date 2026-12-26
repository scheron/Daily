// @vitest-environment happy-dom
// @ts-nocheck
import {nextTick} from "vue"
import {Settings} from "luxon"
import {createPinia, setActivePinia} from "pinia"
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest"

import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {mount} from "@vue/test-utils"
import {mockBridgeIPC} from "../../../helpers/bridgeIPC"
import {makeTask} from "../../../helpers/taskFixtures"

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
      "tasks:get-one": vi.fn(async (id) => makeTask({id})),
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
    useTasksStore().tasks = [makeTask({id: "task-1"})]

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
    await nextTick()
  }

  function visibleEntries(root = wrapper) {
    const groups = root.element.matches("section[aria-labelledby]") ? [root] : root.findAll("section[aria-labelledby]")
    return groups.flatMap((group) => {
      const toggle = group.find("h3 button")
      if (!toggle.exists() || toggle.attributes("aria-expanded") === "false") return []
      const controlsId = toggle.attributes("aria-controls")
      const container = controlsId ? document.getElementById(controlsId) : null
      return container ? Array.from(container.children) : []
    })
  }

  function entryTexts(root = wrapper) {
    return visibleEntries(root).map((entry) => entry.textContent.replace(/\s+/g, " ").trim())
  }

  function commentEntries(root = wrapper) {
    return visibleEntries(root).filter((entry) => entry.querySelector('button[aria-label="Delete comment"]'))
  }

  function historyEntries(root = wrapper) {
    return visibleEntries(root).filter((entry) => !entry.querySelector('button[aria-label="Delete comment"]'))
  }

  function buttonWithText(text, root = wrapper) {
    return root.findAll("button").find((button) => button.text().trim() === text)
  }

  it.each(["Back", "Escape"])("keeps choices, scroll and focus after %s [activity#full-timeline]", async (exit) => {
    const content = "First paragraph\n\n**Complete comment**\n\n![Receipt](daily://file/receipt.png)"
    await setup([makeComment("new", "2026-01-02T10:00:00.000Z", {content}), makeComment("old", "2026-01-01T10:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-02T09:00:00.000Z"}],
    })
    const viewAll = buttonWithText("View all")
    await wrapper.get('button[aria-label="Newest first"]').trigger("click")
    await wrapper.get("h3 button").trigger("click")
    const scrollAncestors = []
    for (let el = viewAll.element.parentElement; el && el !== wrapper.element; el = el.parentElement) {
      el.scrollTop = 73
      scrollAncestors.push(el)
    }
    await viewAll.trigger("click")
    await flush()
    for (const el of scrollAncestors) el.scrollTop = 0

    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    const back = timeline.get('button[aria-label="Back"]')
    expect(document.activeElement).toBe(back.element)
    expect(timeline.get("h3 button").attributes("aria-expanded")).toBe("false")
    expect(timeline.get('button[aria-label="Newest first"]').attributes("aria-pressed")).toBe("false")
    expect(timeline.text()).toContain("Created")
    expect(timeline.get("strong").text()).toBe("Complete comment")
    expect(timeline.get("img").attributes("src")).toBe("daily://file/receipt.png")
    expect(timeline.find('button[aria-label="Open comment"]').exists()).toBe(false)
    expect(timeline.text()).not.toContain("View more")
    await timeline.get("strong").trigger("click")
    expect(timeline.exists()).toBe(true)

    await timeline.get("h3 button").trigger("click")
    await timeline.get('button[aria-label="Only comments"]').trigger("click")
    await timeline.get('button[aria-label="Newest first"]').trigger("click")
    expect(timeline.text()).not.toContain("Created")
    expect(entryTexts(timeline)).toEqual([expect.stringContaining("Complete comment"), expect.stringContaining("comment old")])

    if (exit === "Back") await back.trigger("click")
    else await back.trigger("keydown", {key: "Escape", code: "Escape"})
    await flush()
    expect(wrapper.find('section[aria-label="Activity timeline"]').exists()).toBe(false)
    expect(document.activeElement).toBe(viewAll.element)
    expect(scrollAncestors.some((el) => el.scrollTop === 73)).toBe(true)
    expect(wrapper.get('button[aria-label="Only comments"]').attributes("aria-pressed")).toBe("true")
    expect(wrapper.get('button[aria-label="Newest first"]').attributes("aria-pressed")).toBe("true")
    expect(wrapper.findAll("h3 button").map((button) => button.attributes("aria-expanded"))).toEqual(["true", "true"])
  })

  it("opens another task in details with all days expanded and default Activity choices [activity#full-timeline]", async () => {
    await setup([], {
      "comments:get-by-task": vi.fn(async (id) => [makeComment(id, "2026-01-01T10:00:00.000Z", {taskId: id})]),
    })
    await wrapper.get('button[aria-label="Newest first"]').trigger("click")
    await wrapper.get('button[aria-label="Only comments"]').trigger("click")
    await wrapper.get("h3 button").trigger("click")
    await buttonWithText("View all").trigger("click")
    const {useTaskEditorStore} = await import("@/stores/task-editor")
    await useTaskEditorStore().open("task-2")
    await flush()

    expect(wrapper.find('section[aria-label="Activity timeline"]').exists()).toBe(false)
    expect(wrapper.get("h3 button").attributes("aria-expanded")).toBe("true")
    expect(entryTexts()[0]).toContain("comment task-2")
    expect(wrapper.get('button[aria-label="Newest first"]').attributes("aria-pressed")).toBe("true")
    expect(wrapper.get('button[aria-label="Only comments"]').attributes("aria-pressed")).toBe("false")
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
    useTasksStore().tasks.push(makeTask({id: "task-2"}))
    await useTaskEditorStore().open("task-2")
    await flush()
    await buttonWithText("View all").trigger("click")
    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    expect(entryTexts(timeline)).toEqual([expect.stringContaining("Edited")])

    finishPreviousHistory([{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-01T10:00:00.000Z"}])
    await flush()
    expect(entryTexts(timeline)).toEqual([expect.stringContaining("Edited")])
    expect(timeline.text()).not.toContain("Created")
  })

  it("shows newest activity first by default", async () => {
    await setup([
      makeComment("old", "2026-01-01T09:00:00.000Z"),
      makeComment("middle", "2026-01-01T10:00:00.000Z"),
      makeComment("new", "2026-01-01T11:00:00.000Z"),
    ])

    expect(entryTexts()).toEqual([
      expect.stringContaining("comment new"),
      expect.stringContaining("comment middle"),
      expect.stringContaining("comment old"),
    ])
  })

  it("hides and restores one day's comments and history without affecting another day", async () => {
    await setup([makeComment("latest", "2026-01-02T10:00:00.000Z"), makeComment("earlier", "2026-01-01T10:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-02T09:00:00.000Z"}],
    })

    const day = wrapper.get("h3 button")
    const bothDays = [expect.stringContaining("comment latest"), expect.stringContaining("Created"), expect.stringContaining("comment earlier")]

    expect(day.attributes("aria-expanded")).toBe("true")
    expect(entryTexts()).toEqual(bothDays)

    await day.trigger("click")
    expect(day.attributes("aria-expanded")).toBe("false")
    expect(entryTexts()).toEqual([expect.stringContaining("comment earlier")])

    await day.trigger("click")
    expect(day.attributes("aria-expanded")).toBe("true")
    expect(entryTexts()).toEqual(bothDays)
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

    const sortButton = wrapper.get('button[aria-label="Newest first"]')
    expect(sortButton.attributes("aria-pressed")).toBe("true")
    await sortButton.trigger("click")

    expect(sortButton.attributes("aria-pressed")).toBe("false")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Dec 31, 2025", "Jan 1, 2026", "Jan 2, 2026"])
    expect(commentEntries().map((entry) => entry.textContent)).toEqual([
      expect.stringContaining("comment old"),
      expect.stringContaining("comment middle"),
      expect.stringContaining("comment new"),
    ])

    await wrapper.get('button[aria-label="Only comments"]').trigger("click")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2026", "Jan 2, 2026"])
    expect(sortButton.attributes("aria-pressed")).toBe("false")
    await sortButton.trigger("click")
    expect(sortButton.attributes("aria-pressed")).toBe("true")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 2, 2026", "Jan 1, 2026"])
    expect(commentEntries().map((entry) => entry.textContent)).toEqual([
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

    await buttonWithText("View all").trigger("click")
    const timeline = wrapper.get('section[aria-label="Activity timeline"]')
    const groups = timeline.findAll("section[aria-labelledby]")
    expect(groups.map((group) => group.find("h3").text())).toEqual(["Jan 1, 2027", "Dec 31, 2026"])
    expect(groups[1].text()).toContain("comment before")
    expect(groups[1].text()).not.toContain("comment after")
    expect(entryTexts(groups[0])).toEqual([expect.stringContaining("comment after"), expect.stringContaining("comment offset")])
    await timeline.get('button[aria-label="Newest first"]').trigger("click")
    expect(entryTexts(timeline)).toEqual([
      expect.stringContaining("comment before"),
      expect.stringContaining("comment offset"),
      expect.stringContaining("comment after"),
    ])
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
    expect(historyEntries().map((row) => row.textContent.replace(/\s+/g, " ").trim())).toEqual([
      expect.stringContaining("Tomorrow → Nov 9"),
      expect.stringContaining("Yesterday → Today"),
    ])
  })

  it("removes days without comments when Only comments hides their events", async () => {
    await setup([makeComment("c1", "2027-01-01T01:00:00.000Z")], {
      history: [{id: "e1", taskId: "task-1", type: "created", createdAt: "2026-12-30T01:00:00.000Z"}],
    })

    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2027", "Dec 30, 2026"])
    await wrapper.get('button[aria-label="Only comments"]').trigger("click")
    expect(wrapper.findAll("h3").map((heading) => heading.text())).toEqual(["Jan 1, 2027"])
    expect(wrapper.text()).toContain("comment c1")
  })

  it("invites the first note instead of drawing an empty list", async () => {
    await setup([])

    expect(wrapper.text()).toContain("No activity yet")
    expect(wrapper.get('textarea[aria-label="Write a comment"]').attributes("placeholder")).toBe("Write a comment…")
  })

  it("mixes history into the feed by time and drops it under only comments", async () => {
    await setup([makeComment("c1", "2026-01-01T10:00:00.000Z")], {
      history: [
        {id: "e2", taskId: "task-1", type: "completed", createdAt: "2026-01-01T11:00:00.000Z"},
        {id: "e1", taskId: "task-1", type: "created", createdAt: "2026-01-01T09:00:00.000Z"},
      ],
    })

    const text = () => wrapper.text().replace(/\s+/g, " ")
    expect(text().indexOf("Completed")).toBeLessThan(text().indexOf("comment c1"))
    expect(text().indexOf("comment c1")).toBeLessThan(text().indexOf("Created"))

    await wrapper.get('button[aria-label="Only comments"]').trigger("click")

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

    await wrapper.get('button[aria-label="Newest first"]').trigger("click")
    expect(text().indexOf("comment c1")).toBeLessThan(text().indexOf("comment c2"))
    expect(text().indexOf("comment c2")).toBeLessThan(text().indexOf("Restored"))
    expect(text().indexOf("Restored")).toBeLessThan(text().indexOf("Created"))
    expect(text().indexOf("Created")).toBeLessThan(text().indexOf("Edited"))

    await wrapper.get('button[aria-label="Only comments"]').trigger("click")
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
      historyEntries().map((row) => ({
        source: row.querySelector('[role="img"]')?.getAttribute("aria-label") ?? null,
        at: row.querySelector("time")?.getAttribute("datetime") ?? null,
        text: row.textContent.replace(/\s+/g, " ").trim(),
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
    expect(commentEntries().map((row) => row.textContent)).toEqual([expect.stringContaining("comment between")])

    await wrapper.get('button[aria-label="Newest first"]').trigger("click")
    expect(historyRows()).toEqual([...newestFirst].reverse())
  })

  it("identifies manual comments and the Daily Assistant through accessible source icons", async () => {
    await setup([
      makeComment("typed", "2026-01-01T09:00:00.000Z"),
      makeComment("from-agent", "2026-01-01T10:00:00.000Z", {kind: "agent", provider: "daily_agent"}),
    ])

    const [, typedRow] = entryTexts()

    expect(wrapper.findAll('[role="img"][aria-label]').map((source) => source.attributes("aria-label"))).toEqual(["Daily Assistant", "Comment"])
    expect(typedRow).not.toContain("Agent")
    expect(typedRow).not.toContain("MCP")
  })

  it("keeps real MCP provider names and falls back to MCP when unnamed", async () => {
    await setup([
      makeComment("via-claude", "2026-01-01T09:00:00.000Z", {kind: "mcp", provider: "claude"}),
      makeComment("via-stranger", "2026-01-01T10:00:00.000Z", {kind: "mcp", provider: "some-new-client"}),
      makeComment("via-nobody", "2026-01-01T11:00:00.000Z", {kind: "mcp", provider: null}),
      makeComment("via-empty", "2026-01-01T12:00:00.000Z", {kind: "mcp", provider: "  "}),
    ])

    expect(wrapper.findAll('[role="img"][aria-label]').map((source) => source.attributes("aria-label"))).toEqual([
      "MCP",
      "MCP",
      "some-new-client",
      "claude",
    ])
  })

  it("places a newly saved comment above existing activity", async () => {
    await setup([makeComment("existing", "2026-01-01T09:00:00.000Z")], {
      "comments:create": vi.fn(async (taskId, content) => ({
        comments: {upserted: [makeComment("written", "2026-01-01T12:00:00.000Z", {taskId, content})]},
      })),
    })

    await wrapper.get('textarea[aria-label="Write a comment"]').setValue("  a note worth keeping  ")
    await wrapper.get('button[aria-label="Send comment"]').trigger("click")
    await flush()

    expect(bridge["comments:create"]).toHaveBeenCalledWith("task-1", "a note worth keeping")
    expect(entryTexts()).toEqual([expect.stringContaining("a note worth keeping"), expect.stringContaining("comment existing")])
  })

  it("sends a new comment on cmd enter", async () => {
    await setup([], {
      "comments:create": vi.fn(async (taskId, content) => ({
        comments: {upserted: [makeComment("written", "2026-01-01T12:00:00.000Z", {taskId, content})]},
      })),
    })

    await wrapper.get('textarea[aria-label="Write a comment"]').setValue("sent from the keyboard")
    await wrapper.get('textarea[aria-label="Write a comment"]').trigger("keydown", {key: "Enter", code: "Enter", metaKey: true})
    await flush()

    expect(bridge["comments:create"]).toHaveBeenCalledWith("task-1", "sent from the keyboard")
  })

  it("clears the composer on escape without sending", async () => {
    await setup([])

    await wrapper.get('textarea[aria-label="Write a comment"]').setValue("half a thought")
    await wrapper.get('textarea[aria-label="Write a comment"]').trigger("keydown", {key: "Escape", code: "Escape"})

    expect(wrapper.get('textarea[aria-label="Write a comment"]').element.value).toBe("")
    expect(bridge["comments:create"]).not.toHaveBeenCalled()
  })

  it("shows a zero-padded local comment time with its full accessible timestamp while content focus reaches actions [activity#visible-time]", async () => {
    await setup([makeComment("c1", "2026-01-01T15:05:06.000Z")])
    const row = wrapper.find('[tabindex="0"]')
    await row.get("p").trigger("click")
    await nextTick()

    expect(document.activeElement).toBe(row.element)
    const times = row.findAll("time")
    expect(times.map((time) => time.attributes("datetime"))).toEqual(["2026-01-01T15:05:06.000Z"])
    expect(times[0].text()).toBe("01:05")
    expect(times[0].attributes("aria-label")).toBe("02 Jan 2026 01:05:06")
  })

  it("keeps a comment when its deletion is cancelled", async () => {
    await setup([makeComment("c1", "2026-01-01T09:00:00.000Z")])
    await wrapper.get('button[aria-label="Delete comment"]').trigger("click")
    await nextTick()
    const cancel = Array.from(document.body.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Cancel")
    cancel.dispatchEvent(new Event("click", {bubbles: true}))
    await flush()

    expect(wrapper.text()).toContain("comment c1")
    expect(bridge["comments:delete"]).not.toHaveBeenCalled()
  })

  it("takes a comment out of the thread once the delete is confirmed", async () => {
    await setup([makeComment("c1", "2026-01-01T09:00:00.000Z")], {
      "comments:delete": vi.fn(async (id) => ({comments: {removed: [id]}})),
    })

    await wrapper.get('button[aria-label="Delete comment"]').trigger("click")
    await nextTick()

    const confirm = Array.from(document.body.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Delete")
    confirm.dispatchEvent(new Event("click", {bubbles: true}))
    await flush()

    expect(bridge["comments:delete"]).toHaveBeenCalledWith("c1")
    expect(wrapper.text()).toContain("No activity yet")
  })
})
