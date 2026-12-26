import type {Subtask, Task, TaskComment, TaskEvent} from "@daily/protocol"

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-1",
    branchId: "main",
    milestoneId: null,
    status: "in_progress",
    content: "Task",
    minimized: false,
    priority: "none",
    orderIndex: 1024,
    scheduled: {date: "2030-01-02", time: "09:00:00", timezone: "UTC"},
    estimatedTime: 0,
    spentTime: 0,
    tags: [],
    createdAt: "2030-01-01T00:00:00Z",
    updatedAt: "2030-01-01T00:00:00Z",
    deletedAt: null,
    ...overrides,
  }
}

export function makeSubtask(overrides: Partial<Subtask> = {}): Subtask {
  return {
    id: "subtask-1",
    taskId: "task-1",
    content: "Subtask",
    done: false,
    orderKey: "a",
    createdAt: "2030-01-01T00:00:00Z",
    updatedAt: "2030-01-01T00:00:00Z",
    deletedAt: null,
    ...overrides,
  }
}

export function makeTaskEvent(overrides: Partial<TaskEvent> = {}): TaskEvent {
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

export function makeTaskComment(overrides: Partial<TaskComment> = {}): TaskComment {
  return {
    id: "comment-1",
    taskId: "task-1",
    branchId: "main",
    content: "Comment",
    kind: "manual",
    provider: null,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
    deletedAt: null,
    ...overrides,
  }
}
