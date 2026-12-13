import {createHash} from "node:crypto"

import {NO_PROJECT_ID} from "@daily/protocol"

import {TaskSearchIndex} from "../search/TaskSearchIndex"

import type {Branch, SnapshotTask, Task, TaskSearchPage, TaskSearchRequest, TaskSearchResult} from "@daily/protocol"
import type {SearchOptions} from "../../types/search"
import type {BranchModel} from "../models/BranchModel"
import type {TaskModel} from "../models/TaskModel"

export class SearchService {
  private _searchIndex = new TaskSearchIndex(Infinity)
  private _contentFingerprints = new Map<Task["id"], string>()

  constructor(
    private _taskModel: TaskModel,
    private _branchModel: BranchModel,
  ) {}

  async initializeIndex(): Promise<void> {
    const tasks = this._taskModel.getTaskList({includeBacklog: true})
    this._searchIndex.setTasks(tasks)
    this._contentFingerprints = new Map(tasks.map(({id, content}) => [id, fingerprintContent(content)]))
  }

  async searchTasks(query: string, options?: SearchOptions): Promise<TaskSearchResult[]> {
    if (!query.trim()) return []

    const matches = this._searchIndex.search(query, options)
    return this._hydrate(matches.map(({task, matches, score}) => ({id: task.id, matches, score})))
  }

  async searchTaskPage(request: TaskSearchRequest): Promise<TaskSearchPage> {
    const query = request.query.trim()
    const {mode, projectIds, milestoneIds, tagIds, statuses, plannedDate} = request
    const byId = mode === "id"
    const hasFilters = projectIds?.length || milestoneIds?.length || tagIds?.length || statuses?.length || (plannedDate && plannedDate.kind !== "any")
    if (!query && (byId || !hasFilters)) return {items: [], total: 0, revision: ""}

    const eligibleIds = this._taskModel.getSearchCandidateIds({...request, query})
    const matches =
      query && !byId
        ? this._searchIndex
            .search(query, {eligibleIds: new Set(eligibleIds), limit: eligibleIds.length})
            .map(({task, score, matches}) => ({id: task.id, score, matches}))
        : eligibleIds.map((id) => ({id, score: 0}))
    if (!matches.length) return {items: [], total: 0, revision: ""}

    const branches = this._getBranchesById()
    const ids = matches.map(({id}) => id)
    const {tasks, tags} = this._taskModel.getSearchFingerprints(ids)
    const projectIdsInResults = new Set(tasks.map(({branch_id}) => branch_id ?? NO_PROJECT_ID))
    const projects = Array.from(projectIdsInResults, (id) => branches.get(id) ?? null)
    // Body edits can share an updatedAt timestamp.
    const contentFingerprints = ids.map((id) => this._contentFingerprints.get(id) ?? null)
    const revision = createHash("sha256")
      .update(JSON.stringify([query, ids, tasks, contentFingerprints, tags, projects]))
      .digest("base64url")
    const isCurrent = request.revision === undefined || request.revision === revision
    const offset = isCurrent && Number.isSafeInteger(request.offset) ? Math.max(0, request.offset ?? 0) : 0
    const limit = Number.isSafeInteger(request.limit) ? Math.max(0, Math.min(request.limit ?? 100, 100)) : 100

    return {items: this._hydrate(matches.slice(offset, offset + limit), branches), total: matches.length, revision}
  }

  applySyncedTasks(upserted: SnapshotTask[], removed: Task["id"][] = []) {
    for (const {id, content, updated_at, scheduled_date, scheduled_time, scheduled_timezone, deleted_at} of upserted) {
      if (deleted_at) this.removeTaskFromIndex(id)
      else {
        this._updateIndexedTask({
          id,
          content,
          updatedAt: updated_at,
          scheduled: scheduled_date ? {date: scheduled_date, time: scheduled_time ?? "", timezone: scheduled_timezone ?? ""} : null,
        })
      }
    }
    for (const id of removed) this.removeTaskFromIndex(id)
  }

  async updateTaskInIndex(task: Task): Promise<void> {
    this._updateIndexedTask(task)
  }

  removeTaskFromIndex(taskId: string) {
    this._searchIndex.removeTask(taskId)
    this._contentFingerprints.delete(taskId)
  }

  getIndexSize(): number {
    return this._searchIndex.getSize()
  }

  private _updateIndexedTask(task: Pick<Task, "id" | "content" | "updatedAt" | "scheduled">) {
    this._searchIndex.updateTask(task)
    this._contentFingerprints.set(task.id, fingerprintContent(task.content))
  }

  private _hydrate(
    page: (Pick<TaskSearchResult, "matches" | "score"> & {id: Task["id"]})[],
    branches?: Map<Branch["id"], Branch>,
  ): TaskSearchResult[] {
    if (!page.length) return []

    const branchMap = branches ?? this._getBranchesById()
    return page.flatMap(({id, ...result}) => {
      const task = this._taskModel.getTask(id)
      return task ? [{...result, task, branch: branchMap.get(task.branchId) ?? null}] : []
    })
  }

  private _getBranchesById() {
    return new Map(this._branchModel.getBranchList({includeDeleted: true}).map((branch) => [branch.id, branch]))
  }
}

function fingerprintContent(content: string) {
  return createHash("sha256").update(content).digest("base64url")
}
