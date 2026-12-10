import {toRaw} from "vue"
import {createEventHook} from "@vueuse/core"
import {defineStore, storeToRefs} from "pinia"

import {applyChangeset} from "@/utils/storage/applyChangeset"
import {sortTagsByName} from "@/utils/tags/sortTagsByName"
import {useBranchesStore} from "../branches"
import {useMilestonesStore} from "../milestones"
import {useSubtasksStore} from "../subtasks"
import {useTagsStore} from "../tags"
import {useTaskCommentsStore} from "../task-comments"
import {useTaskRelationsStore} from "../task-relations"
import {useTasksStore} from "../tasks"

import type {Changeset} from "@daily/core"

/**
 * Applies every `storage:changed` broadcast to the in-memory collections — this window's own
 * writes echoed back, another window's write, and a sync pull all arrive the same way. Created at
 * bootstrap in every window that holds the collections, so a broadcast landing mid-load is not
 * missed.
 */
export const useStorageChangesStore = defineStore("storageChanges", () => {
  const {tasks} = storeToRefs(useTasksStore())
  const {tags} = storeToRefs(useTagsStore())
  const {branches} = storeToRefs(useBranchesStore())
  const {milestones} = storeToRefs(useMilestonesStore())
  const {relations} = storeToRefs(useTaskRelationsStore())
  const taskCommentsStore = useTaskCommentsStore()
  const subtasksStore = useSubtasksStore()

  const onStorageDataChanged = createEventHook<Changeset>()

  window.BridgeIPC["storage:on-changed"](async (changeset) => {
    const tagsBefore = toRaw(tags.value)
    applyChangeset({tasks, milestones, tags, branches, relations}, changeset)
    if (toRaw(tags.value) !== tagsBefore) tags.value = sortTagsByName(tags.value)
    taskCommentsStore.applyBroadcast(changeset)
    subtasksStore.applyBroadcast(changeset)

    onStorageDataChanged.trigger(changeset)
  })

  return {
    onStorageDataChanged: onStorageDataChanged.on,
  }
})
