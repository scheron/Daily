// @vitest-environment happy-dom
import {describe, expect, it} from "vitest"

import {createTaskChipElement} from "@/utils/tasks/createTaskChipElement"

import type {TaskChipData} from "@/types/tasks"

const CHIP: TaskChipData = {
  id: "DT-tgYAT0g33lAVOWNooneHz",
  hash: "ooneHz",
  status: "done",
  icon: "check-check",
  label: "Done",
}

describe("createTaskChipElement", () => {
  it("creates an interactive chip with data-task-chip, accessible label, hash, and no native title attribute", () => {
    const el = createTaskChipElement(CHIP, {interactive: true})

    expect(el.dataset.taskChip).toBe(CHIP.id)
    expect(el.getAttribute("aria-label")).toBe("Open task ooneHz (Done)")
    expect(el.getAttribute("title")).toBeNull()
    expect(el.textContent).toBe("ooneHz")
  })

  it("creates a non-interactive chip without data-task-chip or native title attribute", () => {
    const el = createTaskChipElement(CHIP, {interactive: false})

    expect(el.dataset.taskChip).toBeUndefined()
    expect(el.getAttribute("aria-label")).toBeNull()
    expect(el.getAttribute("title")).toBeNull()
    expect(el.textContent).toBe("ooneHz")
  })
})
