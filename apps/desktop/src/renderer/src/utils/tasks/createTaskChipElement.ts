import "./taskChip.css"

import type {TaskChipData} from "@/types/tasks"

type TaskChipElementOptions = {
  interactive?: boolean
}

/** Builds a compact inline task chip without a native `title` attribute so browser tooltips never overlap `TaskPreviewPopup`. */
export function createTaskChipElement(chip: TaskChipData, options?: TaskChipElementOptions): HTMLButtonElement | HTMLSpanElement {
  const SVG_NS = "http://www.w3.org/2000/svg"
  const interactive = options?.interactive ?? true
  const element = interactive ? document.createElement("button") : document.createElement("span")
  element.className = "daily-task-chip"
  element.dataset.taskStatus = chip.status

  if (element instanceof HTMLButtonElement) {
    element.type = "button"
    element.dataset.taskChip = chip.id
    element.setAttribute("aria-label", `Open task ${chip.hash} (${chip.label})`)
  }

  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("class", "daily-task-chip-icon")
  svg.setAttribute("aria-hidden", "true")
  svg.setAttribute("fill", "currentColor")

  const use = document.createElementNS(SVG_NS, "use")
  use.setAttribute("href", `#${chip.icon}`)
  svg.append(use)

  const hash = document.createElement("span")
  hash.textContent = chip.hash

  element.append(svg, hash)
  return element
}
