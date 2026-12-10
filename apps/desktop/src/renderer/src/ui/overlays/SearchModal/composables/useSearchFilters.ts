import {computed, shallowRef, watch} from "vue"

import {groupTasksByDay, sortMilestones, sortTags} from "@daily/protocol"
import {removeDuplicates} from "@daily/std"

import {useBranchesStore} from "@/stores/branches"
import {useMilestonesStore} from "@/stores/milestones"
import {useTagsStore} from "@/stores/tags"
import {useTasksStore} from "@/stores/tasks"

import type {Branch, Milestone, PlannedDateFilter, Tag, TaskStatus} from "@daily/protocol"
import type {SearchFilters} from "../types"

type SearchSelection = {
  projectIds: Branch["id"][]
  milestoneIds: Milestone["id"][]
  tagNames: Tag["name"][]
  statuses: TaskStatus[]
  plannedDate: PlannedDateFilter
}

export function useSearchFilters() {
  const branchesStore = useBranchesStore()
  const milestonesStore = useMilestonesStore()
  const tagsStore = useTagsStore()
  const tasksStore = useTasksStore()

  const selection = shallowRef<SearchSelection>({projectIds: [], milestoneIds: [], tagNames: [], statuses: [], plannedDate: {kind: "any"}})

  const projects = computed(() => branchesStore.orderedBranches.filter((branch) => !branch.deletedAt))
  const liveMilestones = computed(() => milestonesStore.milestones.filter((milestone) => !milestone.deletedAt))
  const liveTags = computed(() => tagsStore.tags.filter((tag) => !tag.deletedAt))
  const projectIds = computed(() => selection.value.projectIds)
  const projectScope = computed(() => new Set(projectIds.value))
  const milestones = computed(() =>
    sortMilestones([...milestonesStore.milestonesMap.values()].filter((milestone) => !milestone.deletedAt && inScope(milestone.branchId))),
  )
  const scopedTags = computed(() => liveTags.value.filter((tag) => inScope(tag.branchId)))
  const tags = computed(() => sortTags(removeDuplicates(scopedTags.value, "name")))
  const days = computed(() => groupTasksByDay({tasks: tasksStore.tasks.filter((task) => inScope(task.branchId) && !task.deletedAt), tags: []}))
  const plannedDate = computed({
    get: () => selection.value.plannedDate,
    set: (plannedDate: PlannedDateFilter) => (selection.value = {...selection.value, plannedDate}),
  })
  const filters = computed<SearchFilters | null>((previous) => {
    const {projectIds, milestoneIds, tagNames, statuses, plannedDate} = selection.value
    if (!projectIds.length && !milestoneIds.length && !tagNames.length && !statuses.length && plannedDate.kind === "any") return null

    const tagIds = new Set(tagNames.length ? scopedTags.value.filter((tag) => tagNames.includes(tag.name)).map((tag) => tag.id) : [])
    if (
      previous?.projectIds === projectIds &&
      previous.milestoneIds === milestoneIds &&
      previous.statuses === statuses &&
      previous.plannedDate === plannedDate &&
      previous.tagIds?.length === tagIds.size &&
      previous.tagIds.every((id) => tagIds.has(id))
    ) {
      return previous
    }
    return {projectIds, milestoneIds, tagIds: [...tagIds], statuses, plannedDate}
  })

  function inScope(projectId: Branch["id"]) {
    return !projectScope.value.size || projectScope.value.has(projectId)
  }

  function toggleProject(id: Branch["id"]) {
    selection.value = pruneSelection({...selection.value, projectIds: toggleSelection(selection.value.projectIds, id)})
  }

  function toggleMilestone(id: Milestone["id"]) {
    selection.value = {...selection.value, milestoneIds: toggleSelection(selection.value.milestoneIds, id)}
  }

  function toggleTag(name: Tag["name"]) {
    selection.value = {...selection.value, tagNames: toggleSelection(selection.value.tagNames, name)}
  }

  function toggleStatus(status: TaskStatus) {
    selection.value = {...selection.value, statuses: toggleSelection(selection.value.statuses, status)}
  }

  function resetFilters() {
    selection.value = {projectIds: [], milestoneIds: [], tagNames: [], statuses: [], plannedDate: {kind: "any"}}
  }

  function pruneSelection(current: SearchSelection) {
    const projectIds = current.projectIds.filter((id) => projects.value.some((project) => project.id === id))
    const scope = new Set(projectIds)
    const milestoneIds = current.milestoneIds.filter((id) =>
      liveMilestones.value.some((milestone) => milestone.id === id && (!scope.size || scope.has(milestone.branchId))),
    )
    const tagNames = current.tagNames.filter((name) => liveTags.value.some((tag) => tag.name === name && (!scope.size || scope.has(tag.branchId))))
    if (
      projectIds.length === current.projectIds.length &&
      milestoneIds.length === current.milestoneIds.length &&
      tagNames.length === current.tagNames.length
    ) {
      return current
    }
    return {...current, projectIds, milestoneIds, tagNames}
  }

  // Storage changesets update tags and milestones before projects.
  watch([projects, liveMilestones, liveTags], () => {
    selection.value = pruneSelection(selection.value)
  })

  return {selection, filters, projects, milestones, tags, days, plannedDate, toggleProject, toggleMilestone, toggleTag, toggleStatus, resetFilters}
}

function toggleSelection<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((selected) => selected !== value) : [...values, value]
}
