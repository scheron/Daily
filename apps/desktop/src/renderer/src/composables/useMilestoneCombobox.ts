import {computed, ref, toValue} from "vue"

import {sortMilestones} from "@daily/protocol"

import {toasts} from "@/composables/useToasts"
import {useMilestonesStore} from "@/stores/milestones"

import type {MilestoneWithProgress} from "@/stores/milestones"
import type {Milestone, Task} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

type MilestoneComboboxRow = {kind: "none"} | {kind: "milestone"; milestone: MilestoneWithProgress}

type MilestoneComboboxOptions = {
  task: MaybeRefOrGetter<Pick<Task, "branchId" | "milestoneId">>
  onUpdate: (milestoneId: Milestone["id"] | null) => void
  onClose: () => void
}

export function useMilestoneCombobox(options: MilestoneComboboxOptions) {
  const milestonesStore = useMilestonesStore()

  const query = ref("")

  const sortedMilestones = computed(() => sortMilestones(milestonesStore.milestonesForBranch(toValue(options.task).branchId)))
  const rows = computed<MilestoneComboboxRow[]>(() => [
    {kind: "none"},
    ...sortedMilestones.value.map((milestone): MilestoneComboboxRow => ({kind: "milestone", milestone})),
  ])

  function getRowId(row: MilestoneComboboxRow): Milestone["id"] | null {
    return row.kind === "none" ? null : row.milestone.id
  }

  function getRowKey(row: MilestoneComboboxRow): string {
    return getRowId(row) ?? "none"
  }

  function getRowLabel(row: MilestoneComboboxRow): string {
    return row.kind === "none" ? "No milestone" : row.milestone.name
  }

  function isSelected(row: MilestoneComboboxRow): boolean {
    return toValue(options.task).milestoneId === getRowId(row)
  }

  function selectRow(row: MilestoneComboboxRow) {
    if (!isSelected(row)) options.onUpdate(getRowId(row))
  }

  async function createMilestone() {
    const name = query.value.trim()
    if (!name) return

    const created = await milestonesStore.createMilestone(name, null, toValue(options.task).branchId)
    if (!created) {
      toasts.error("Failed to create milestone")
      return
    }

    options.onUpdate(created.id)
    options.onClose()
  }

  return {
    query,
    rows,
    getRowKey,
    getRowLabel,
    isSelected,
    selectRow,
    createMilestone,
  }
}
