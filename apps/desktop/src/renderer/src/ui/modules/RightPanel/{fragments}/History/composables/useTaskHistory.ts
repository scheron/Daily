import {computed, onScopeDispose, ref, watch} from "vue"
import {storeToRefs} from "pinia"

import {Storage} from "@/api"
import {useStorageChangesStore} from "@/stores/storage-changes"
import {useTaskEditorStore} from "@/stores/task-editor"
import {useTasksStore} from "@/stores/tasks"

import type {TaskEvent} from "@daily/protocol"

export function useTaskHistory() {
  let request = 0

  const storageChangesStore = useStorageChangesStore()
  const tasksStore = useTasksStore()
  const {editingTaskId} = storeToRefs(useTaskEditorStore())

  const events = ref<TaskEvent[]>([])

  const task = computed(() => (editingTaskId.value ? tasksStore.findTaskById(editingTaskId.value) : null))
  const updatedAt = computed(() => task.value?.updatedAt ?? null)
  const signature = computed(() => (task.value ? `${task.value.id}:${updatedAt.value}` : null))

  const isEmpty = computed(() => events.value.length === 0)

  async function revalidate(): Promise<void> {
    const currentRequest = ++request
    const id = task.value?.id
    if (!id) {
      events.value = []
      return
    }
    const history = await Storage.getTaskHistory(id)
    if (request === currentRequest && task.value?.id === id) events.value = history
  }

  watch(editingTaskId, () => {
    events.value = []
  })
  watch(signature, revalidate, {immediate: true})

  const {off} = storageChangesStore.onStorageDataChanged(revalidate)
  onScopeDispose(off)

  return {task, events, isEmpty}
}
