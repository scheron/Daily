import {Storage} from "@/api"
import {toasts} from "@/composables/useToasts"
import {useBranchesStore} from "@/stores/branches"
import {useFilterStore} from "@/stores/filter"
import {useProjectScopeStore} from "@/stores/project-scope"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"
import {useUiStore} from "@/stores/ui"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {getActiveTagNames} from "@/utils/tags/getActiveTagNames"

import type {TaskSearchResult} from "@daily/protocol"

export function useSearchTaskNavigation() {
  const tasksStore = useTasksStore()
  const branchesStore = useBranchesStore()
  const filterStore = useFilterStore()
  const projectScopeStore = useProjectScopeStore()
  const taskEditorStore = useTaskEditorStore()
  const uiStore = useUiStore()

  const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal()

  async function prepareNavigation(result: TaskSearchResult): Promise<"board" | "editor" | null> {
    let task = await readAvailableTask(result)
    if (!task) return null

    if (!task.scheduled) {
      if (taskEditorStore.editingTaskId === task.id) return "editor"
      if (!(await confirmLeaveIfDirty())) return null
      task = await readAvailableTask(result)
      if (!task) return null
    }

    if (task.scheduled) {
      filterStore.setFrame("day")
      uiStore.setCalendarDockTab("days")
    }

    if (!projectScopeStore.projectIdsInScope.includes(task.branchId)) {
      if (!(await projectScopeStore.activateProjectInSet(task.branchId))) await branchesStore.setActiveBranch(task.branchId)
    }

    if (!task.scheduled) {
      void taskEditorStore.open(task.id)
      return "editor"
    }

    if (filterStore.activeTagIds.size) {
      const names = projectScopeStore.isMultiProjectMode ? getActiveTagNames(tasksStore.projectTasks, filterStore.activeTagIds) : null
      const isVisible = task.tags.some((tag) => (names ? names.has(tag.name) : filterStore.activeTagIds.has(tag.id)))
      if (!isVisible) filterStore.clearActiveTags()
    }
    tasksStore.setActiveDay(task.scheduled.date)
    return "board"
  }

  async function readAvailableTask(result: TaskSearchResult) {
    const task = await Storage.getTask(result.task.id)
    if (!task || task.deletedAt) {
      toasts.error("Task is no longer available")
      return null
    }

    if (result.branch?.id === task.branchId && result.branch.deletedAt) {
      toasts.error("Task belongs to a deleted project")
      return null
    }
    return task
  }

  return {prepareNavigation}
}
