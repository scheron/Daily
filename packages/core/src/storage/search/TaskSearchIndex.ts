import {normalize} from "@daily/std"

import {SearchEngine} from "./SearchEngine"

import type {Task} from "@daily/protocol"
import type {SearchOptions, SearchResult, SearchTask} from "../../types/search"

/**
 * Manages the task search index lifecycle
 * Handles CRUD operations and coordinates with SearchEngine
 */
export class TaskSearchIndex {
  private _engine = new SearchEngine()

  constructor(private _normalizedContentLimit?: number) {}

  /**
   * Build or rebuild the entire search index from tasks
   */
  setTasks(tasks: Task[], consumeWork?: SearchOptions["consumeWork"]) {
    const searchTasks = tasks.map((task) => {
      consumeWork?.(1 + task.content.length)
      return this._taskToSearchTask(task)
    })
    this._engine.buildIndex(searchTasks)
  }

  /**
   * Update an existing task in the index
   */
  updateTask(task: Pick<Task, "id" | "content" | "updatedAt" | "scheduled">) {
    const searchTask = this._taskToSearchTask(task)
    this._engine.updateTask(searchTask)
  }

  /**
   * Remove a task from the index
   */
  removeTask(taskId: string) {
    this._engine.removeTask(taskId)
  }

  /**
   * Search for tasks matching the query
   */
  search(query: string, options?: SearchOptions): SearchResult[] {
    return this._engine.search(query, options)
  }

  /**
   * Get the current number of indexed tasks
   */
  getSize(): number {
    return this._engine.getIndexSize()
  }

  private _taskToSearchTask(task: Pick<Task, "id" | "content" | "updatedAt" | "scheduled">): SearchTask {
    return {
      id: task.id,
      content: task.content,
      plainText: normalize(task.content, this._normalizedContentLimit),
      updatedAt: task.updatedAt,
      date: task.scheduled?.date ?? "",
    }
  }
}
