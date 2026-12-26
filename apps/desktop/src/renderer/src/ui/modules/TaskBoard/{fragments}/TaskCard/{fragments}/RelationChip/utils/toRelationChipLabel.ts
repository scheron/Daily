import type {TaskRelationChip} from "@/stores/task-relations"

export function toRelationChipLabel(chip: TaskRelationChip) {
  const prefix: Record<TaskRelationChip["kind"], string> = {
    "blocked-by": "Blocked by",
    blocks: "Blocks",
    linked: "Linked",
  }
  return `${prefix[chip.kind]} ${chip.count}`
}
