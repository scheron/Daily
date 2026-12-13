import type {TaskSearchRequest} from "@daily/protocol"

export type SearchFilters = Omit<TaskSearchRequest, "query" | "mode" | "offset" | "limit">
