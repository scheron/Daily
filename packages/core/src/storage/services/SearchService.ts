import {TaskSearchIndex} from "../search/TaskSearchIndex"

import type {Task, TaskSearchPage, TaskSearchRequest, TaskSearchResult} from "@daily/protocol"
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
      return {items: [], total: 0}
    }

    const eligibleIds = this._taskModel.getSearchCandidateIds(request)
    const offset = Number.isSafeInteger(request.offset) ? Math.max(0, request.offset ?? 0) : 0
    const limit = Number.isSafeInteger(request.limit) ? Math.max(0, Math.min(request.limit ?? 100, 100)) : 100

    if (!query) {
      const page = eligibleIds.slice(offset, offset + limit).map((id) => ({id, score: 0}))
      return {items: this._hydrate(page), total: eligibleIds.length}
    }

    const ranked = this._searchIndex.search(query, {eligibleIds: new Set(eligibleIds), limit: eligibleIds.length})
    const page = ranked.slice(offset, offset + limit).map(({task, score, matches}) => ({id: task.id, score, matches}))
    return {items: this._hydrate(page), total: ranked.length}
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

  private _hydrate(page: (Pick<TaskSearchResult, "matches" | "score"> & {id: Task["id"]})[]): TaskSearchResult[] {
    if (!page.length) return []

    const branches = this._branchModel.getBranchList({includeDeleted: true})
    const branchMap = new Map(branches.map((branch) => [branch.id, branch]))
    return page.flatMap(({id, ...result}) => {
      const task = this._taskModel.getTask(id)
      return task ? [{...result, task, branch: branchMap.get(task.branchId) ?? null}] : []
    })
  }
}
