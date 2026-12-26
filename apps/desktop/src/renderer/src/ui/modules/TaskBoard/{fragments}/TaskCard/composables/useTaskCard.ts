import {computed, toValue} from "vue"

import {boardColumnForStatus, NO_PROJECT_ID, sortTags} from "@daily/protocol"
import {toDateLabel} from "@daily/std"

import {TASK_COLUMNS} from "@/constants/ui"
import {useBranchesStore} from "@/stores/branches"
import {useFilterStore} from "@/stores/filter"
import {useMilestonesStore} from "@/stores/milestones"
import {useProjectScopeStore} from "@/stores/project-scope"
import {useSettingsStore} from "@/stores/settings"
import {useSubtasksStore} from "@/stores/subtasks"
import {useTagsStore} from "@/stores/tags"
import {useTaskCommentsStore} from "@/stores/task-comments"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTaskRelationsStore} from "@/stores/task-relations"
import {useTasksStore} from "@/stores/tasks"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {toShortDurationLabel} from "@/utils/date/toShortDurationLabel"
import {toTaskTitle} from "@shared/utils/tasks/toTaskTitle"
import {useTaskModel} from "./useTaskModel"

import type {BaseContextMenuItem} from "@/ui/base/BaseContextMenu"
import type {Tag, Task, TaskRelationSets} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

export function useTaskCard(task: MaybeRefOrGetter<Task>) {
  const tasksStore = useTasksStore()
  const tagsStore = useTagsStore()
  const taskEditorStore = useTaskEditorStore()
  const taskRelationsStore = useTaskRelationsStore()
  const taskCommentsStore = useTaskCommentsStore()
  const subtasksStore = useSubtasksStore()
  const milestonesStore = useMilestonesStore()
  const filterStore = useFilterStore()
  const branchesStore = useBranchesStore()
  const projectScopeStore = useProjectScopeStore()
  const settingsStore = useSettingsStore()

  const taskModel = useTaskModel(task)
  const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal()

  const title = computed(() => toTaskTitle(toValue(task).content) || "Untitled task")
  const tags = computed<Tag[]>(() =>
    sortTags(
      toValue(task)
        .tags.map((t) => tagsStore.tagsMap.get(t.id))
        .filter(Boolean) as Tag[],
    ),
  )
  const milestone = computed(() => {
    const milestoneId = toValue(task).milestoneId
    return milestoneId ? (milestonesStore.milestonesMap.get(milestoneId) ?? null) : null
  })
  const timePair = computed(() => {
    const current = toValue(task)
    const spent = toShortDurationLabel(current.spentTime)
    const estimate = toShortDurationLabel(current.estimatedTime)
    if (!spent && !estimate) return null
    return {spent: spent || "–", estimate: estimate || "–", hasSpent: Boolean(spent)}
  })
  const hasRelation = computed(() => taskRelationsStore.chipByTaskId.has(toValue(task).id))
  const commentCount = computed(() => taskCommentsStore.commentCountOf(toValue(task).id))
  const commentLabel = computed(() => (commentCount.value ? `${commentCount.value} ${commentCount.value === 1 ? "comment" : "comments"}` : ""))
  const subtaskCount = computed(() => subtasksStore.countOf(toValue(task).id))
  const project = computed(() => branchesStore.branchesMap.get(toValue(task).branchId) ?? null)
  const projectName = computed(() => {
    const branchId = toValue(task).branchId
    return projectScopeStore.isMultiProjectMode && branchId !== NO_PROJECT_ID ? (project.value?.name ?? "") : ""
  })
  const footerDayLabel = computed(() => {
    const current = toValue(task)
    if (filterStore.frame !== "milestone" || !current.scheduled) return ""
    return toDateLabel(current.scheduled.date, {short: true})
  })
  const hasMetrics = computed(
    () => hasRelation.value || Boolean(footerDayLabel.value) || Boolean(timePair.value) || commentCount.value > 0 || Boolean(subtaskCount.value),
  )
  const hasPriority = computed(() => toValue(task).priority !== "none")
  const hasFooter = computed(() => tags.value.length > 0 || hasMetrics.value || hasPriority.value)
  const currentRelations = computed<TaskRelationSets>(() => {
    const related = taskRelationsStore.relatedTasksByTaskId.get(toValue(task).id)
    return {
      blockedBy: (related?.blockedBy ?? []).map((item) => item.id),
      blocks: (related?.blocks ?? []).map((item) => item.id),
    }
  })
  const boardMode = computed(() => settingsStore.settings?.appearance?.boardMode ?? "normal")
  const statusOptions = computed(() => TASK_COLUMNS.filter((option) => boardColumnForStatus(option.status, boardMode.value) === option.status))
  const activeStatus = computed(() => boardColumnForStatus(toValue(task).status, boardMode.value))
  const menuItems = computed<BaseContextMenuItem[]>(() => {
    const current = toValue(task)
    return [
      {value: "status", label: "Status", icon: "circle-pulse", children: true},
      {value: "tags", label: "Tags", icon: "tags", children: true},
      {value: "reschedule", label: "Reschedule", icon: "calendar", children: true},
      ...(current.status === "ready_for_agent" && current.scheduled ? [{value: "clear-date", label: "Clear date", icon: "calendar" as const}] : []),
      {separator: true},
      {value: "branch", label: "Project", icon: "project", children: true},
      {value: "milestone", label: "Milestone", icon: "milestone", children: true},
      {value: "priority", label: "Priority", icon: "priority-high", children: true},
      {separator: true},
      {value: "time-estimate", label: "Time estimate", icon: "stopwatch", children: true},
      {value: "time-spent", label: "Time spent", icon: "check-check", children: true},
      {separator: true},
      {value: "blocks", label: "Blocks", icon: "ban", children: true},
      {value: "blocked-by", label: "Blocked by", icon: "alert-triangle", children: true},
      {separator: true},
      {
        value: "move",
        label: "Move",
        icon: "move",
        children: [
          {value: "move-top", label: "Move to Top", icon: "chevrons-up", disabled: !taskModel.canMoveToTop.value},
          {value: "move-up", label: "Move Up", icon: "chevron-up", disabled: !taskModel.canMoveUp.value},
          {value: "move-down", label: "Move Down", icon: "chevron-down", disabled: !taskModel.canMoveDown.value},
          {value: "move-bottom", label: "Move to Bottom", icon: "chevrons-down", disabled: !taskModel.canMoveToBottom.value},
        ],
      },
      {separator: true},
      {
        value: "copy",
        label: "Copy",
        icon: "copy",
        children: [
          {value: "copy-id", label: "Copy Task ID", icon: "copy-id"},
          {value: "copy-task", label: "Copy Task", icon: "copy"},
        ],
      },
      {value: "duplicate", label: "Duplicate Task", icon: "duplicate"},
      {separator: true},
      {value: "delete", label: "Delete", icon: "trash", class: "text-error hover:bg-error/10", classIcon: "text-error", classLabel: "text-error"},
    ]
  })

  async function openCard() {
    const current = toValue(task)
    if (taskEditorStore.editingTaskId === current.id) return

    const proceed = await confirmLeaveIfDirty()
    if (!proceed) return
    taskEditorStore.open(current.id)
  }

  function selectMenuAction(value: string | undefined) {
    if (value === "move-top") return taskModel.moveToTop()
    if (value === "move-up") return taskModel.moveUp()
    if (value === "move-down") return taskModel.moveDown()
    if (value === "move-bottom") return taskModel.moveToBottom()
    if (value === "clear-date") return tasksStore.updateTask(toValue(task).id, {scheduled: null})
    if (value === "duplicate") return taskModel.duplicateTask()
    if (value === "copy-id") return taskModel.copyTaskIdToClipboard()
    if (value === "copy-task") return taskModel.copyTaskToClipboard()
  }

  return {
    title,
    tags,
    milestone,
    timePair,
    hasRelation,
    commentCount,
    commentLabel,
    subtaskCount,
    project,
    projectName,
    footerDayLabel,
    hasMetrics,
    hasPriority,
    hasFooter,
    currentRelations,
    statusOptions,
    activeStatus,
    menuItems,
    taskModel,
    openCard,
    selectMenuAction,
  }
}
