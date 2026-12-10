import {createHash} from "node:crypto"

import {NO_PROJECT_ID} from "@daily/protocol"

import {TaskSearchIndex} from "../search/TaskSearchIndex"

import type {Branch, SnapshotTask, Task, TaskSearchPage, TaskSearchRequest, TaskSearchResult} from "@daily/protocol"
import type {SearchOptions} from "../../types/search"
import type {BranchModel} from "../models/BranchModel"
import type {TaskModel} from "../models/TaskModel"

export class SearchService {
  private _searchIndex = new TaskSearchIndex()

  constructor(
    private _taskModel: TaskModel,
    private _branchModel: BranchModel,
  ) {}

  async initializeIndex(): Promise<void> {
    this._searchIndex.setTasks(this._taskModel.getTaskList({includeBacklog: true}))
  }

  async searchTasks(query: string, options?: SearchOptions): Promise<TaskSearchResult[]> {
    if (!query.trim()) return []

    const matches = this._searchIndex.search(query, options)
    return this._hydrate(matches.map(({task, matches, score}) => ({id: task.id, matches, score})))
  }

  async searchTaskPage(request: TaskSearchRequest): Promise<TaskSearchPage> {
    const query = request.query.trim()
    const {projectIds, milestoneIds, tagIds, statuses, plannedDate} = request
    if (
      !query &&
      !projectIds?.length &&
      !milestoneIds?.length &&
      !tagIds?.length &&
      !statuses?.length &&
      (!plannedDate || plannedDate.kind === "any")
    ) {
      return {items: [], total: 0, revision: ""}
    }

    const eligibleIds = this._taskModel.getSearchCandidateIds(request)
    const matches = query
      ? this._searchIndex
          .search(query, {eligibleIds: new Set(eligibleIds), limit: eligibleIds.length})
          .map(({task, score, matches}) => ({id: task.id, score, matches}))
      : eligibleIds.map((id) => ({id, score: 0}))
    if (!matches.length) return {items: [], total: 0, revision: ""}

    const branches = this._getBranchesById()
    const hash = createHash("sha256").update(JSON.stringify(matches))
    const matchedProjects = new Set<Branch["id"]>()
    for (const row of this._taskModel.getSearchResultRows(matches.map(({id}) => id))) {
      hash.update(JSON.stringify(row))
      matchedProjects.add(row.branch_id ?? NO_PROJECT_ID)
    }
    for (const id of matchedProjects) hash.update(JSON.stringify(branches.get(id) ?? null))
    const revision = hash.digest("base64url")
    const isCurrent = request.revision === undefined || request.revision === revision
    const offset = isCurrent && Number.isSafeInteger(request.offset) ? Math.max(0, request.offset ?? 0) : 0
    const limit = Number.isSafeInteger(request.limit) ? Math.max(0, Math.min(request.limit ?? 100, 100)) : 100

    return {items: this._hydrate(matches.slice(offset, offset + limit), branches), total: matches.length, revision}
  }

  applySyncedTasks(upserted: SnapshotTask[], removed: Task["id"][] = []) {
    for (const {id, content, updated_at, scheduled_date, scheduled_time, scheduled_timezone, deleted_at} of upserted) {
      if (deleted_at) this.removeTaskFromIndex(id)
      else {
        this._searchIndex.updateTask({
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
    this._searchIndex.updateTask(task)
  }

  removeTaskFromIndex(taskId: string) {
    this._searchIndex.removeTask(taskId)
  }

  getIndexSize(): number {
    return this._searchIndex.getSize()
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
