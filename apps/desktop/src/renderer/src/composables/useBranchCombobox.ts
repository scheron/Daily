import {computed, ref, toValue} from "vue"

import {toasts} from "@/composables/useToasts"
import {useBranchesStore} from "@/stores/branches"
import {getProjectName} from "@/utils/projects/getProjectName"

import type {Branch} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

type BranchComboboxRow = {kind: "all"} | {kind: "project"; branch: Branch}

type BranchComboboxOptions = {
  selectedId: MaybeRefOrGetter<Branch["id"] | null>
  selectedIds?: MaybeRefOrGetter<readonly Branch["id"][] | undefined>
  hasAllProjects?: MaybeRefOrGetter<boolean | undefined>
  isAllProjectsSelected?: MaybeRefOrGetter<boolean | undefined>
  isMultiSelect?: MaybeRefOrGetter<boolean | undefined>
  onSelect: (branch: Branch, options: {isMulti: boolean}) => void
  onSelectAll: () => void
  onClose: () => void
}

export function useBranchCombobox(options: BranchComboboxOptions) {
  const branchesStore = useBranchesStore()

  const query = ref("")

  const rows = computed<BranchComboboxRow[]>(() => {
    const projects = branchesStore.orderedBranches.map((branch): BranchComboboxRow => ({kind: "project", branch}))
    return toValue(options.hasAllProjects) ? [{kind: "all"}, ...projects] : projects
  })

  function getRowKey(row: BranchComboboxRow): string {
    return row.kind === "all" ? "all-projects" : row.branch.id
  }

  function getRowLabel(row: BranchComboboxRow): string {
    return row.kind === "all" ? "All projects" : getProjectName(row.branch)
  }

  function isRowSelected(row: BranchComboboxRow): boolean {
    if (toValue(options.isAllProjectsSelected)) return true
    if (row.kind === "all") return false
    return (toValue(options.selectedIds) ?? [toValue(options.selectedId)]).includes(row.branch.id)
  }

  function isMultiClick(row: BranchComboboxRow, event?: Pick<MouseEvent, "metaKey">): boolean {
    return Boolean(toValue(options.isMultiSelect) && row.kind === "project" && event?.metaKey)
  }

  function onSelect(row: BranchComboboxRow, event?: Pick<MouseEvent, "metaKey">) {
    if (row.kind === "project") {
      options.onSelect(row.branch, {isMulti: isMultiClick(row, event)})
      return
    }
    options.onSelectAll()
  }

  async function onCreate() {
    const name = query.value.trim()
    if (!name) return

    const created = await branchesStore.createBranch(name)
    if (!created) {
      toasts.error("Failed to create project")
      return
    }

    options.onSelect(created, {isMulti: false})
    options.onClose()
  }

  return {
    query,
    rows,
    getRowKey,
    getRowLabel,
    isRowSelected,
    isMultiClick,
    onSelect,
    onCreate,
  }
}
