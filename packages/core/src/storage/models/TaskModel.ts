import {NO_PROJECT_ID} from "@daily/protocol"
import {notUndefined} from "@daily/std"

import {logger} from "../../utils/logger"
import {rowToTask} from "./_rowMappers"

import type {Branch, ISODate, Milestone, Tag, Task, TaskSearchRequest} from "@daily/protocol"
import type {SqliteDriver} from "../../database/SqliteDriver"
import type {TaskInternal} from "../../types/storage"

const TASK_SELECT = `
  SELECT
    t.id,
    t.status,
    t.content,
    t.minimized,
    t.priority,
    t.order_index,
    t.scheduled_date,
    t.scheduled_time,
    t.scheduled_timezone,
    t.estimated_time,
    t.spent_time,
    t.branch_id,
    t.milestone_id,
    t.created_at,
    t.updated_at,
    t.deleted_at,
    (SELECT json_group_array(json_object(
      'id', tg.id, 'branchId', tg.branch_id, 'name', tg.name, 'color', tg.color,
      'createdAt', tg.created_at, 'updatedAt', tg.updated_at, 'deletedAt', tg.deleted_at
    )) FROM task_tags tt JOIN tags tg ON tt.tag_id = tg.id AND tg.deleted_at IS NULL
     WHERE tt.task_id = t.id) AS tags_json
  FROM tasks t
`

export class TaskModel {
  constructor(private db: SqliteDriver) {}

  getTaskList(params?: {
    from?: ISODate
    to?: ISODate
    limit?: number
    branchId?: Branch["id"]
    includeDeleted?: boolean
    /** Include tasks with no schedule. Defaults to false: every existing caller keeps meaning "dated tasks only". */
    includeBacklog?: boolean
  }): Task[] {
    const conditions: string[] = []
    const values: any[] = []

    if (!params?.includeDeleted) {
      conditions.push("t.deleted_at IS NULL")
    }

    if (!params?.includeBacklog) {
      conditions.push("t.scheduled_date IS NOT NULL")
    }

    if (params?.from) {
      conditions.push("t.scheduled_date >= ?")
      values.push(params.from)
    }

    if (params?.to) {
      conditions.push("t.scheduled_date <= ?")
      values.push(params.to)
    }

    if (params?.branchId) {
      if (params.branchId === NO_PROJECT_ID) {
        conditions.push("(t.branch_id = ? OR t.branch_id IS NULL)")
        values.push(NO_PROJECT_ID)
      } else {
        conditions.push("t.branch_id = ?")
        values.push(params.branchId)
      }
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
    let sql = `${TASK_SELECT} ${where} ORDER BY t.scheduled_date, t.order_index`

    if (notUndefined(params?.limit) && Number.isFinite(params.limit)) {
      sql += ` LIMIT ${params.limit}`
    }

    const rows = this.db.prepare(sql).all(...values) as any[]

    logger.info(logger.CONTEXT.TASKS, `Loaded ${rows.length} tasks from database`)

    return rows.map(rowToTask)
  }

  getSearchCandidateIds({query, mode, projectIds, milestoneIds, statuses, tagIds, plannedDate}: TaskSearchRequest): Task["id"][] {
    const conditions = ["t.deleted_at IS NULL"]
    const values: string[] = []

    if (mode === "id") {
      conditions.push("t.id = ?")
      values.push(query)
    }
    if (projectIds?.length) {
      conditions.push("COALESCE(t.branch_id, ?) IN (SELECT value FROM json_each(?))")
      values.push(NO_PROJECT_ID, JSON.stringify(projectIds))
    }
    if (milestoneIds?.length) {
      conditions.push("t.milestone_id IN (SELECT value FROM json_each(?))")
      values.push(JSON.stringify(milestoneIds))
    }
    if (statuses?.length) {
      conditions.push("t.status IN (SELECT value FROM json_each(?))")
      values.push(JSON.stringify(statuses))
    }
    if (tagIds?.length) {
      conditions.push(`EXISTS (
        SELECT 1 FROM task_tags tt JOIN tags tg ON tg.id = tt.tag_id AND tg.deleted_at IS NULL
        WHERE tt.task_id = t.id AND tt.tag_id IN (SELECT value FROM json_each(?))
      )`)
      values.push(JSON.stringify(tagIds))
    }

    switch (plannedDate?.kind) {
      case "date":
        conditions.push("t.scheduled_date = ?")
        values.push(plannedDate.date)
        break
      case "range":
        conditions.push("t.scheduled_date BETWEEN ? AND ?")
        values.push(plannedDate.start, plannedDate.end)
        break
      case "undated":
        conditions.push("t.scheduled_date IS NULL")
        break
    }

    const sql = `SELECT t.id FROM tasks t WHERE ${conditions.join(" AND ")} ORDER BY t.scheduled_date, t.order_index, t.id`
    return (this.db.prepare(sql).all(...values) as {id: Task["id"]}[]).map(({id}) => id)
  }

  getSearchFingerprints(ids: Task["id"][]) {
    const taskIds = JSON.stringify(ids)
    const tasks = this.db
      .prepare(
        `
        SELECT t.id, t.branch_id, json_array(
          t.updated_at, t.created_at, t.status, t.minimized, t.priority, t.order_index,
          t.scheduled_date, t.scheduled_time, t.scheduled_timezone, t.estimated_time, t.spent_time, t.milestone_id,
          (SELECT json_group_array(tt.tag_id ORDER BY tt.tag_id) FROM task_tags tt WHERE tt.task_id = t.id)
        ) AS fingerprint
        FROM tasks t WHERE t.id IN (SELECT value FROM json_each(?)) ORDER BY t.id
      `,
      )
      .all<{id: Task["id"]; branch_id: Branch["id"] | null; fingerprint: string}>(taskIds)
    const tags = this.db
      .prepare(
        `
        SELECT json_array(id, updated_at, name, color, branch_id, created_at) AS fingerprint
        FROM tags WHERE deleted_at IS NULL AND id IN (
          SELECT tag_id FROM task_tags WHERE task_id IN (SELECT value FROM json_each(?))
        ) ORDER BY id
      `,
      )
      .all<{fingerprint: string}>(taskIds)
    return {tasks, tags}
  }

  getTask(id: Task["id"]): Task | null {
    const sql = `${TASK_SELECT} WHERE t.id = ?`
    const row = this.db.prepare(sql).get(id) as any

    if (!row) {
      logger.debug(logger.CONTEXT.TASKS, `Task not found: ${id}`)
      return null
    }

    logger.debug(logger.CONTEXT.TASKS, `Returned task: ${id}`)
    return rowToTask(row)
  }

  addTaskSpentTime(id: Task["id"], seconds: number): Task | null {
    const updated = this.db
      .prepare("UPDATE tasks SET spent_time = spent_time + ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
      .run(seconds, new Date().toISOString(), id)

    return updated.changes ? this.getTask(id) : null
  }

  createTask(task: Omit<TaskInternal, "createdAt" | "updatedAt">): Task | null {
    const id = task.id
    const now = new Date().toISOString()
    const branchId = task.branchId ?? NO_PROJECT_ID
    const tags = task.tags ?? []
    const orderIndex = Number.isFinite(task.orderIndex) ? task.orderIndex : Date.parse(now)
    const scheduledDate = task.scheduled?.date ?? null
    const scheduledTime = task.scheduled?.time ?? null
    const scheduledTimezone = task.scheduled?.timezone ?? null

    const run = this.db.transaction(() => {
      this.db
        .prepare(
          `
        INSERT INTO tasks (
          id, status, content, minimized, priority, order_index,
          scheduled_date, scheduled_time, scheduled_timezone,
          estimated_time, spent_time, branch_id, milestone_id,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        )
        .run(
          id,
          task.status,
          task.content,
          task.minimized ? 1 : 0,
          task.priority,
          orderIndex,
          scheduledDate,
          scheduledTime,
          scheduledTimezone,
          task.estimatedTime,
          task.spentTime,
          branchId,
          task.milestoneId ?? null,
          now,
          now,
          task.deletedAt ?? null,
        )

      for (const tagId of tags) {
        this.db.prepare(`INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)`).run(id, tagId)
      }
    })

    run()

    logger.storage("Created", "TASKS", id)
    return this.getTask(id)
  }

  /** Whether a milestone exists and belongs to the given project. Used to refuse a cross-project reference before it is written. */
  milestoneBelongsToBranch(milestoneId: Milestone["id"], branchId: Branch["id"]): boolean {
    const row = this.db.prepare(`SELECT 1 FROM milestones WHERE id = ? AND branch_id = ?`).get(milestoneId, branchId)
    return Boolean(row)
  }

  updateTask(id: Task["id"], updates: Partial<TaskInternal>): Task | null {
    const now = new Date().toISOString()
    const setClauses: string[] = []
    const values: any[] = []

    if (notUndefined(updates.status)) {
      setClauses.push("status = ?")
      values.push(updates.status)
    }

    if (notUndefined(updates.content)) {
      setClauses.push("content = ?")
      values.push(updates.content)
    }

    if (notUndefined(updates.minimized)) {
      setClauses.push("minimized = ?")
      values.push(updates.minimized ? 1 : 0)
    }

    if (notUndefined(updates.priority)) {
      setClauses.push("priority = ?")
      values.push(updates.priority)
    }

    if (notUndefined(updates.orderIndex)) {
      setClauses.push("order_index = ?")
      values.push(updates.orderIndex)
    }

    if (notUndefined(updates.estimatedTime)) {
      setClauses.push("estimated_time = ?")
      values.push(updates.estimatedTime)
    }

    if (notUndefined(updates.spentTime)) {
      setClauses.push("spent_time = ?")
      values.push(updates.spentTime)
    }

    if (notUndefined(updates.branchId)) {
      setClauses.push("branch_id = ?")
      values.push(updates.branchId)
    }

    if (notUndefined(updates.milestoneId)) {
      setClauses.push("milestone_id = ?")
      values.push(updates.milestoneId)
    }

    if (notUndefined(updates.deletedAt)) {
      setClauses.push("deleted_at = ?")
      values.push(updates.deletedAt)
    }

    if (notUndefined(updates.scheduled)) {
      if (updates.scheduled === null) {
        setClauses.push("scheduled_date = NULL", "scheduled_time = NULL", "scheduled_timezone = NULL")
      } else {
        if (notUndefined(updates.scheduled.date)) {
          setClauses.push("scheduled_date = ?")
          values.push(updates.scheduled.date)
        }
        if (notUndefined(updates.scheduled.time)) {
          setClauses.push("scheduled_time = ?")
          values.push(updates.scheduled.time)
        }
        if (notUndefined(updates.scheduled.timezone)) {
          setClauses.push("scheduled_timezone = ?")
          values.push(updates.scheduled.timezone)
        }
      }
    }

    const run = this.db.transaction(() => {
      if (setClauses.length > 0) {
        this.db
          .prepare(
            `
          UPDATE tasks SET ${setClauses.join(", ")}, updated_at = ? WHERE id = ?
        `,
          )
          .run(...values, now, id)
      } else {
        this.db.prepare(`UPDATE tasks SET updated_at = ? WHERE id = ?`).run(now, id)
      }

      if (notUndefined(updates.tags)) {
        this.db.prepare(`DELETE FROM task_tags WHERE task_id = ?`).run(id)
        for (const tagId of updates.tags) {
          this.db.prepare(`INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)`).run(id, tagId)
        }
      }
    })

    run()

    logger.storage("Updated", "TASKS", id)
    return this.getTask(id)
  }

  deleteTask(id: Task["id"]): boolean {
    const now = new Date().toISOString()
    const result = this.db.prepare(`UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?`).run(now, now, id)

    logger.storage("Deleted", "TASKS", id)
    return result.changes > 0
  }

  /** Soft-deletes every task in a project in one statement. Returns the ids it touched, so the caller can drop exactly those from the search index. */
  deleteTasksByBranch(branchId: Branch["id"]): Task["id"][] {
    const now = new Date().toISOString()
    const rows = this.db
      .prepare(`UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE branch_id = ? AND deleted_at IS NULL RETURNING id`)
      .all<{id: string}>(now, now, branchId)

    logger.info(logger.CONTEXT.TASKS, `Deleted ${rows.length} tasks for branch ${branchId}`)
    return rows.map((row) => row.id)
  }

  getDeletedTasks(params?: {limit?: number; branchId?: Branch["id"]}): Task[] {
    const conditions: string[] = ["t.deleted_at IS NOT NULL", "t.deleted_at >= '2000-01-01'"]
    const values: any[] = []

    if (params?.branchId) {
      if (params.branchId === NO_PROJECT_ID) {
        conditions.push("(t.branch_id = ? OR t.branch_id IS NULL)")
        values.push(NO_PROJECT_ID)
      } else {
        conditions.push("t.branch_id = ?")
        values.push(params.branchId)
      }
    }

    const where = `WHERE ${conditions.join(" AND ")}`
    let sql = `${TASK_SELECT} ${where} ORDER BY t.deleted_at DESC`

    if (notUndefined(params?.limit) && Number.isFinite(params.limit)) {
      sql += ` LIMIT ${params.limit}`
    }

    const rows = this.db.prepare(sql).all(...values) as any[]

    logger.info(logger.CONTEXT.TASKS, `Loaded ${rows.length} deleted tasks from database`)

    return rows.map(rowToTask)
  }

  restoreTask(id: Task["id"]): Task | null {
    const now = new Date().toISOString()
    this.db.prepare(`UPDATE tasks SET deleted_at = NULL, updated_at = ? WHERE id = ?`).run(now, id)

    logger.storage("Restored", "TASKS", id)
    return this.getTask(id)
  }

  permanentlyDeleteTask(id: Task["id"]): boolean {
    const now = new Date().toISOString()
    const result = this.db
      .prepare(
        `
      UPDATE tasks SET deleted_at = '1970-01-01T00:00:00.000Z', updated_at = ? WHERE id = ?
    `,
      )
      .run(now, id)

    logger.storage("Permanently Deleted", "TASKS", id)
    return result.changes > 0
  }

  permanentlyDeleteAllDeletedTasks(branchId?: Branch["id"]): number {
    const now = new Date().toISOString()
    let result

    if (branchId) {
      if (branchId === NO_PROJECT_ID) {
        result = this.db
          .prepare(
            `
          UPDATE tasks SET deleted_at = '1970-01-01T00:00:00.000Z', updated_at = ?
          WHERE deleted_at IS NOT NULL AND deleted_at >= '2000-01-01'
          AND (branch_id = ? OR branch_id IS NULL)
        `,
          )
          .run(now, branchId)
      } else {
        result = this.db
          .prepare(
            `
          UPDATE tasks SET deleted_at = '1970-01-01T00:00:00.000Z', updated_at = ?
          WHERE deleted_at IS NOT NULL AND deleted_at >= '2000-01-01'
          AND branch_id = ?
        `,
          )
          .run(now, branchId)
      }
    } else {
      result = this.db
        .prepare(
          `
        UPDATE tasks SET deleted_at = '1970-01-01T00:00:00.000Z', updated_at = ?
        WHERE deleted_at IS NOT NULL AND deleted_at >= '2000-01-01'
      `,
        )
        .run(now)
    }

    logger.info(logger.CONTEXT.TASKS, `Permanently deleted ${result.changes} tasks`)
    return result.changes
  }

  addTaskTags(taskId: Task["id"], tagIds: Tag["id"][]): Task | null {
    for (const tagId of tagIds) {
      this.db.prepare(`INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)`).run(taskId, tagId)
    }

    logger.debug(logger.CONTEXT.TASKS, `Added ${tagIds.length} tags to task ${taskId}`)
    return this.getTask(taskId)
  }

  removeTaskTags(taskId: Task["id"], tagIds: Tag["id"][]): Task | null {
    for (const tagId of tagIds) {
      this.db.prepare(`DELETE FROM task_tags WHERE task_id = ? AND tag_id = ?`).run(taskId, tagId)
    }

    logger.debug(logger.CONTEXT.TASKS, `Removed ${tagIds.length} tags from task ${taskId}`)
    return this.getTask(taskId)
  }
}
