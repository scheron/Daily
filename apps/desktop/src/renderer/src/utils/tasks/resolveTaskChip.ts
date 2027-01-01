import {toTaskIdHash} from "@daily/protocol"

import {TASK_COLUMNS} from "@/constants/ui"
import {isAssistantTaskId} from "@shared/utils/tasks/isAssistantTaskId"

import type {TaskChipData} from "@/types/tasks"
import type {Task} from "@daily/protocol"

/** Resolves a standalone `DT-…` ID to chip metadata only when it maps to a live, non-deleted task. */
export function resolveTaskChip(taskId: string, findTask: (id: Task["id"]) => Task | null): TaskChipData | null {
  if (!isAssistantTaskId(taskId)) return null

  const task = findTask(taskId)
  if (!task || task.deletedAt !== null) return null

  const column = TASK_COLUMNS.find((item) => item.status === task.status)
  if (!column) return null

  return {
    id: task.id,
    hash: toTaskIdHash(task.id),
    status: task.status,
    icon: column.icon,
    label: column.label,
  }
}
