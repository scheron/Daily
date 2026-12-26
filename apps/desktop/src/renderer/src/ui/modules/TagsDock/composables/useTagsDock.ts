import {computed, watch} from "vue"
import {storeToRefs} from "pinia"

import {isTaskOnDayBoard, sortTags, sortTasksByOrderIndex} from "@daily/protocol"
import {removeDuplicates} from "@daily/std"

import {useFilterStore} from "@/stores/filter"
import {useProjectScopeStore} from "@/stores/project-scope"
import {useTasksStore} from "@/stores/tasks"
import {getActiveTagNames} from "@/utils/tags/getActiveTagNames"

import type {Tag} from "@daily/protocol"

export function useTagsDock() {
  const tasksStore = useTasksStore()
  const filterStore = useFilterStore()
  const projectScopeStore = useProjectScopeStore()

  const {activeDay} = storeToRefs(tasksStore)
  const {activeMilestoneId, isNoMilestoneActive} = storeToRefs(filterStore)

  const milestoneFrameTasks = computed(() => {
    if (filterStore.isNoMilestoneActive) return tasksStore.tasksWithoutMilestone
    if (filterStore.activeMilestoneId) return tasksStore.tasksByMilestoneId.get(filterStore.activeMilestoneId) ?? []
    return tasksStore.projectTasks
  })

  const dayFrameTasks = computed(() => sortTasksByOrderIndex(tasksStore.projectTasks.filter((task) => isTaskOnDayBoard(task, activeDay.value))))

  const filteredTags = computed(() => {
    const tags = (filterStore.frame === "milestone" ? milestoneFrameTasks.value : dayFrameTasks.value).flatMap((task) => task.tags)
    return sortTags(removeDuplicates(tags, "name"))
  })

  const activeTagNames = computed(() => getActiveTagNames(tasksStore.projectTasks, filterStore.activeTagIds))

  const selectedChipIds = computed<Set<Tag["id"]>>(() => {
    if (!projectScopeStore.isMultiProjectMode) return filterStore.activeTagIds
    return new Set(filteredTags.value.filter((tag) => activeTagNames.value.has(tag.name)).map((tag) => tag.id))
  })

  function onSelectTag(id: Tag["id"]) {
    const chip = filteredTags.value.find((tag) => tag.id === id)
    if (!projectScopeStore.isMultiProjectMode || !chip || !activeTagNames.value.has(chip.name)) {
      filterStore.setActiveTags(id)
      return
    }

    const nameById = new Map(tasksStore.projectTasks.flatMap((task) => task.tags).map((tag) => [tag.id, tag.name]))
    for (const activeId of [...filterStore.activeTagIds]) {
      if (nameById.get(activeId) === chip.name) filterStore.removeActiveTag(activeId)
    }
  }

  watch([activeDay, activeMilestoneId, isNoMilestoneActive], () => filterStore.clearActiveTags())

  watch(filteredTags, (tags) => {
    if (!filterStore.activeTagIds.size) return

    if (projectScopeStore.isMultiProjectMode) {
      const availableNames = new Set(tags.map((tag) => tag.name))
      const nameById = new Map(tasksStore.projectTasks.flatMap((task) => task.tags).map((tag) => [tag.id, tag.name]))
      for (const id of filterStore.activeTagIds) {
        const name = nameById.get(id)
        if (!name || !availableNames.has(name)) filterStore.removeActiveTag(id)
      }
      return
    }

    const availableTagIds = new Set(tags.map((tag) => tag.id))

    for (const id of filterStore.activeTagIds) {
      if (!availableTagIds.has(id)) filterStore.removeActiveTag(id)
    }
  })

  return {
    filteredTags,
    selectedChipIds,
    onSelectTag,
  }
}
