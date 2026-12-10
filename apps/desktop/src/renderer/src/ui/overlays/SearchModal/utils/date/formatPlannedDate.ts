import {toDateLabel} from "@daily/std"

import type {PlannedDateFilter} from "@daily/protocol"

export function formatPlannedDate(filter: PlannedDateFilter): string {
  switch (filter.kind) {
    case "any":
      return "Any date"
    case "undated":
      return "Undated"
    case "date":
      return toDateLabel(filter.date, {short: true})
    case "range": {
      const sameYear = filter.start.slice(0, 4) === filter.end.slice(0, 4)
      return `${toDateLabel(filter.start, {short: true, year: !sameYear})} – ${toDateLabel(filter.end, {short: true})}`
    }
  }
}
