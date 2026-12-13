import type {ISODate} from "./common"
import type {Branch, Milestone, Tag, Task, TaskStatus} from "./storage"

export type PlannedDateFilter = {kind: "any"} | {kind: "date"; date: ISODate} | {kind: "range"; start: ISODate; end: ISODate} | {kind: "undated"}

/** Empty groups impose no restriction. Values in a group are alternatives, and active groups are combined. */
export type TaskSearchRequest = {
  query: string
  mode?: "text" | "id"
  projectIds?: Branch["id"][]
  milestoneIds?: Milestone["id"][]
  tagIds?: Tag["id"][]
  statuses?: TaskStatus[]
  plannedDate?: PlannedDateFilter
  limit?: number
  offset?: number
  /** Revision from the previous page. A mismatch starts at the first page. */
  revision?: string
}

export type TaskSearchPage = {
  items: TaskSearchResult[]
  total: number
  revision: string
}

/**
 * Match information for highlighting
 * Indicates where in the text the match occurred
 */
export type SearchMatch = {
  /** Array of [start, end] positions in the original content */
  indices: [number, number][]
  /** The matched text */
  value: string
  /** The field that was matched (e.g., "plainText") */
  key: string
}

/**
 * Task search result with match information
 */
export type TaskSearchResult = {
  /** Full task with enriched tags */
  task: Task
  /** Branch where this task is located */
  branch: Branch | null
  /** Match positions in the original content */
  matches?: SearchMatch[]
  /** Relevance score (lower is better) */
  score: number
}
