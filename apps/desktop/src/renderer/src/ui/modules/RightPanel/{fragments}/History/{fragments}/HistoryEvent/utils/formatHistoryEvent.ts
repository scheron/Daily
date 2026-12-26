import {NO_PROJECT_ID} from "@daily/protocol"

import {TASK_COLUMNS} from "@/constants/ui"
import {toActivityDateLabel} from "@/ui/modules/RightPanel/utils/toActivityDateLabel"
import {getPriorityLevel} from "@/utils/priority/getPriorityLevel"
import {getProjectName} from "@/utils/projects/getProjectName"

import type {IconName} from "@/types/icons"
import type {Branch, TaskEvent, TaskEventType, TaskPriority, TaskStatus} from "@daily/protocol"

type EventEndpoint = {label: string; icon?: IconName; project?: Pick<Branch, "id" | "emoji">; textClass?: string; color?: string}
type EventTransition = {from: EventEndpoint; to: EventEndpoint}

export function formatHistoryEvent(event: TaskEvent, today: string, branchesMap: ReadonlyMap<string, Branch> = new Map()) {
  const metadata: Record<TaskEventType, {icon: IconName; verb: string}> = {
    created: {icon: "plus", verb: "Created"},
    completed: {icon: "check-check", verb: "Completed"},
    reactivated: {icon: "refresh", verb: "Status changed"},
    discarded: {icon: "archive", verb: "Cancelled"},
    edited: {icon: "pencil", verb: "Edited"},
    deleted: {icon: "trash", verb: "Deleted"},
    restored: {icon: "undo", verb: "Restored"},
    moved: {icon: "move", verb: "Moved"},
    status_changed: {icon: "refresh", verb: "Status changed"},
    priority_changed: {icon: "priority-high", verb: "Priority changed"},
    project_changed: {icon: "project", verb: "Project changed"},
  }

  const {icon, verb} = metadata[event.type]
  const sourceLabel = getSourceLabel(event)
  const transition = getTransition(event, today, branchesMap)

  return {sourceLabel, icon, verb, transition}
}

function getSourceLabel(event: TaskEvent): string | null {
  if (event.kind === "agent") return "Daily Assistant"
  if (event.kind === "mcp") return event.provider?.trim() || "MCP"
  return null
}

function getTransition(event: TaskEvent, today: string, branchesMap: ReadonlyMap<string, Branch>): EventTransition | null {
  if (event.type === "status_changed" && event.fromStatus && event.toStatus) {
    return {from: statusEndpoint(event.fromStatus), to: statusEndpoint(event.toStatus)}
  }
  if (event.type === "priority_changed" && event.fromPriority && event.toPriority) {
    return {from: priorityEndpoint(event.fromPriority), to: priorityEndpoint(event.toPriority)}
  }
  if (event.type === "project_changed" && event.fromBranchId && event.toBranchId) {
    return {from: projectEndpoint(event.fromBranchId, branchesMap), to: projectEndpoint(event.toBranchId, branchesMap)}
  }
  if (event.type === "moved" && (event.fromDate || event.toDate)) {
    return {from: dateEndpoint(event.fromDate, today), to: dateEndpoint(event.toDate, today)}
  }
  return null
}

function statusEndpoint(status: TaskStatus): EventEndpoint {
  const column = TASK_COLUMNS.find((item) => item.status === status)
  return {label: column?.label ?? status, icon: column?.icon, textClass: column?.textClass}
}

function priorityEndpoint(priority: TaskPriority): EventEndpoint {
  const level = getPriorityLevel(priority)
  return {label: level.label, icon: `priority-${level.value}`, color: level.color}
}

function projectEndpoint(id: string, branchesMap: ReadonlyMap<string, Branch>): EventEndpoint {
  const project = branchesMap.get(id)
  return {label: id === NO_PROJECT_ID ? getProjectName(null) : (project?.name ?? id), project: project ?? {id}}
}

function dateEndpoint(date: TaskEvent["fromDate"], today: string): EventEndpoint {
  return {label: date ? toActivityDateLabel(date, today, {year: false}) : "No date", icon: "calendar"}
}
