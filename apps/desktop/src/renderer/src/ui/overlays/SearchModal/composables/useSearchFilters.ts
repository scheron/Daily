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
  const projectIds = computed(() => selection.value.projectIds)
  const projectScope = computed(() => new Set(projectIds.value))
  const milestones = computed(() =>
    sortMilestones([...milestonesStore.milestonesMap.values()].filter((milestone) => !milestone.deletedAt && inScope(milestone.branchId))),
  )
  const scopedTags = computed(() => tagsStore.tags.filter((tag) => !tag.deletedAt && inScope(tag.branchId)))
  const tags = computed(() => sortTags(removeDuplicates(scopedTags.value, "name")))
  const days = computed(() => groupTasksByDay({tasks: tasksStore.tasks.filter((task) => inScope(task.branchId) && !task.deletedAt), tags: []}))
  const plannedDate = computed({
    get: () => selection.value.plannedDate,
    set: (plannedDate: PlannedDateFilter) => (selection.value = {...selection.value, plannedDate}),
  })
  const filters = computed<SearchFilters | null>(() => {
    const {projectIds, milestoneIds, tagNames, statuses, plannedDate} = selection.value
    if (!projectIds.length && !milestoneIds.length && !tagNames.length && !statuses.length && plannedDate.kind === "any") return null

    const tagIds = tagNames.length ? scopedTags.value.filter((tag) => tagNames.includes(tag.name)).map((tag) => tag.id) : []
    return {projectIds, milestoneIds, tagIds, statuses, plannedDate}
  })

  function inScope(projectId: Branch["id"]) {
    return !projectScope.value.size || projectScope.value.has(projectId)
  }

  function toggleProject(id: Branch["id"]) {
    const next = toggleSelection(selection.value.projectIds, id)
    const milestones = new Set(
      milestonesStore.milestones.filter((milestone) => !milestone.deletedAt && next.includes(milestone.branchId)).map(({id}) => id),
    )
    const tags = new Set(tagsStore.tags.filter((tag) => !tag.deletedAt && next.includes(tag.branchId)).map(({name}) => name))
    selection.value = {
      ...selection.value,
      projectIds: next,
      milestoneIds: next.length ? selection.value.milestoneIds.filter((id) => milestones.has(id)) : selection.value.milestoneIds,
      tagNames: next.length ? selection.value.tagNames.filter((name) => tags.has(name)) : selection.value.tagNames,
    }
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

  watch(
    [projects, milestones, scopedTags],
    ([availableProjects, availableMilestones, availableTags]) => {
      const current = selection.value
      const projectIds = current.projectIds.filter((id) => availableProjects.some((project) => project.id === id))
      const milestoneIds = current.milestoneIds.filter((id) => availableMilestones.some((milestone) => milestone.id === id))
      const tagNames = current.tagNames.filter((name) => availableTags.some((tag) => tag.name === name))
      if (
        projectIds.length !== current.projectIds.length ||
        milestoneIds.length !== current.milestoneIds.length ||
        tagNames.length !== current.tagNames.length
      ) {
        selection.value = {...current, projectIds, milestoneIds, tagNames}
      }
    },
    {flush: "sync"},
  )

  return {selection, filters, projects, milestones, tags, days, plannedDate, toggleProject, toggleMilestone, toggleTag, toggleStatus, resetFilters}
}

function toggleSelection<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((selected) => selected !== value) : [...values, value]
}
