import {describe, expect, it} from "vitest"

import {formatHistoryEvent} from "@/ui/modules/RightPanel/{fragments}/History/{fragments}/HistoryEvent/utils/formatHistoryEvent"

import type {Branch, TaskEvent} from "@daily/protocol"

const TODAY = "2026-11-07"

function makeEvent(overrides: Partial<TaskEvent> = {}): TaskEvent {
  return {
    id: "event-1",
    taskId: "task-1",
    branchId: "main",
    type: "created",
    eventDate: "2026-10-31",
    fromDate: null,
    toDate: null,
    createdAt: "2026-10-31T09:00:00.000Z",
    kind: "manual",
    provider: null,
    ...overrides,
  }
}

function makeProject(overrides: Partial<Branch> = {}): Branch {
  return {
    id: "project-1",
    name: "Daily",
    description: "",
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
    ...overrides,
  }
}

describe("formatHistoryEvent", () => {
  it("exposes an MCP event client source with its verb and icon", () => {
    expect(formatHistoryEvent(makeEvent({kind: "mcp", provider: "Codex", type: "edited"}), TODAY)).toEqual({
      sourceLabel: "Codex",
      icon: "pencil",
      verb: "Edited",
      transition: null,
    })
  })

  it("attributes Daily Assistant regardless of saved provider name", () => {
    const formatted = formatHistoryEvent(makeEvent({kind: "agent", provider: "Codex"}), TODAY)

    expect(formatted.sourceLabel).toBe("Daily Assistant")
    expect(formatted.verb).toBe("Created")
    expect(formatted.icon).toBe("plus")
  })

  it("trims MCP provider names and falls back to MCP when blank or null", () => {
    expect(formatHistoryEvent(makeEvent({kind: "mcp", provider: "  Cursor  "}), TODAY).sourceLabel).toBe("Cursor")
    expect(formatHistoryEvent(makeEvent({kind: "mcp", provider: "   "}), TODAY).sourceLabel).toBe("MCP")
    expect(formatHistoryEvent(makeEvent({kind: "mcp", provider: null}), TODAY).sourceLabel).toBe("MCP")
  })

  it("omits source attribution for manual and legacy events even with a leftover provider", () => {
    expect(formatHistoryEvent(makeEvent({provider: "Codex", type: "edited"}), TODAY)).toMatchObject({
      sourceLabel: null,
      verb: "Edited",
    })

    const legacy = makeEvent({type: "completed"})
    Reflect.deleteProperty(legacy, "kind")
    Reflect.deleteProperty(legacy, "provider")
    expect(formatHistoryEvent(legacy, TODAY)).toMatchObject({
      sourceLabel: null,
      verb: "Completed",
    })
  })

  it("formats each exact status transition independently of board mode", () => {
    expect(
      formatHistoryEvent(makeEvent({type: "status_changed", fromStatus: "ready_for_agent", toStatus: "in_progress"}), TODAY).transition,
    ).toMatchObject({
      from: {label: "Ready for Agent"},
      to: {label: "In Progress"},
    })
    expect(formatHistoryEvent(makeEvent({type: "status_changed", fromStatus: "backlog", toStatus: "todo"}), TODAY).transition).toMatchObject({
      from: {label: "Backlog"},
      to: {label: "To Do"},
    })
    expect(formatHistoryEvent(makeEvent({type: "status_changed", fromStatus: "ready_to_merge", toStatus: "done"}), TODAY).transition).toMatchObject({
      from: {label: "Ready to Merge"},
      to: {label: "Done"},
    })
    expect(formatHistoryEvent(makeEvent({type: "status_changed", fromStatus: "done", toStatus: "cancelled"}), TODAY).transition).toMatchObject({
      from: {label: "Done"},
      to: {label: "Cancelled"},
    })
  })

  it("formats scheduling and clearing a day as calendar endpoints", () => {
    expect(formatHistoryEvent(makeEvent({type: "moved", toDate: "2026-10-31"}), TODAY).transition).toEqual({
      from: {label: "No date", icon: "calendar"},
      to: {label: "Oct 31", icon: "calendar"},
    })

    expect(formatHistoryEvent(makeEvent({type: "moved", fromDate: "2026-10-31"}), TODAY).transition).toEqual({
      from: {label: "Oct 31", icon: "calendar"},
      to: {label: "No date", icon: "calendar"},
    })
  })

  it("formats priority and project transitions without treating an unavailable project as No project", () => {
    expect(formatHistoryEvent(makeEvent({type: "priority_changed", fromPriority: "none", toPriority: "urgent"}), TODAY).transition).toMatchObject({
      from: {label: "No priority", icon: "priority-none"},
      to: {label: "Urgent", icon: "priority-urgent"},
    })

    const project = makeProject()
    const branches = new Map([[project.id, project]])

    expect(
      formatHistoryEvent(makeEvent({type: "project_changed", fromBranchId: "main", toBranchId: "project-1"}), TODAY, branches).transition,
    ).toEqual({
      from: {label: "No project", project: {id: "main"}},
      to: {label: "Daily", project},
    })

    expect(
      formatHistoryEvent(makeEvent({type: "project_changed", fromBranchId: "project-gone", toBranchId: "project-1"}), TODAY, branches).transition,
    ).toEqual({
      from: {label: "project-gone", project: {id: "project-gone"}},
      to: {label: "Daily", project},
    })
  })

  it("preserves project metadata including emojis on both transition endpoints", () => {
    const work = makeProject({id: "work", name: "Work", emoji: "💼"})
    const home = makeProject({id: "home", name: "Home", emoji: "🏠"})
    const branches = new Map([
      [work.id, work],
      [home.id, home],
    ])

    expect(formatHistoryEvent(makeEvent({type: "project_changed", fromBranchId: "work", toBranchId: "home"}), TODAY, branches).transition).toEqual({
      from: {label: "Work", project: work},
      to: {label: "Home", project: home},
    })
  })

  it("keeps legacy and incomplete events readable without inventing transition endpoints", () => {
    expect(formatHistoryEvent(makeEvent({type: "reactivated"}), TODAY)).toEqual({
      sourceLabel: null,
      icon: "refresh",
      verb: "Status changed",
      transition: null,
    })

    expect(formatHistoryEvent(makeEvent({type: "moved"}), TODAY)).toEqual({
      sourceLabel: null,
      icon: "move",
      verb: "Moved",
      transition: null,
    })

    expect(formatHistoryEvent(makeEvent({type: "discarded"}), TODAY)).toEqual({
      sourceLabel: null,
      icon: "archive",
      verb: "Cancelled",
      transition: null,
    })

    expect(formatHistoryEvent(makeEvent({type: "deleted"}), TODAY)).toMatchObject({icon: "trash", verb: "Deleted", transition: null})
    expect(formatHistoryEvent(makeEvent({type: "restored"}), TODAY)).toMatchObject({icon: "undo", verb: "Restored", transition: null})
  })
})
