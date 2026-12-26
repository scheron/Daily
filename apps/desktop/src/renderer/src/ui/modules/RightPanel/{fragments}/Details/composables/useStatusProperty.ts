import {computed, toValue} from "vue"

import {boardColumnForStatus} from "@daily/protocol"

import {TASK_COLUMNS} from "@/constants/ui"
import {useSettingsStore} from "@/stores/settings"
import {useTaskEditorStore} from "@/stores/task-editor"

import type {TaskStatus} from "@daily/protocol"
import type {MaybeRefOrGetter} from "vue"

export function useStatusProperty(status: MaybeRefOrGetter<TaskStatus>) {
  const taskEditorStore = useTaskEditorStore()
  const settingsStore = useSettingsStore()

  const boardMode = computed(() => settingsStore.settings?.appearance?.boardMode ?? "normal")
  const options = computed(() => TASK_COLUMNS.filter((option) => boardColumnForStatus(option.status, boardMode.value) === option.status))
  const activeStatus = computed(() => boardColumnForStatus(toValue(status), boardMode.value))
  const active = computed(() => options.value.find((option) => option.status === activeStatus.value) ?? options.value[0])

  function selectStatus(next: TaskStatus) {
    if (next !== toValue(status)) taskEditorStore.patch({status: next})
  }

  return {options, activeStatus, active, selectStatus}
}
