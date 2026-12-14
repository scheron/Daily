<script setup lang="ts">
import {computed, ref} from "vue"
import {storeToRefs} from "pinia"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {openSubtask} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {useTaskSubtasks} from "@/ui/modules/RightPanel/composables/useTaskSubtasks"
import SubtaskDraftItem from "./{fragments}/SubtaskDraftItem"
import SubtaskItem from "./{fragments}/SubtaskItem.vue"

import type {Subtask} from "@daily/protocol"

const {subtaskDraft} = storeToRefs(useTaskEditorStore())

const isHidingCompleted = ref(false)

const {subtasks, count, updateSubtask, removeSubtask} = useTaskSubtasks()
const visibleSubtasks = computed(() => (isHidingCompleted.value ? subtasks.value.filter((subtask) => !subtask.done) : subtasks.value))
const hideCompletedVariant = computed(() => (isHidingCompleted.value ? "ghost-selected" : "ghost-muted"))

function setSubtaskDone(id: Subtask["id"], done: boolean) {
  void updateSubtask(id, {done})
}
</script>

<template>
  <section class="flex flex-col pb-2">
    <div class="flex min-h-8 items-center gap-1.5 px-4 text-sm font-semibold">
      <BaseIcon name="list-checks" class="size-4" />
      <span>Subtasks</span>
      <span v-if="count" class="bg-base-content/10 text-base-content/60 rounded-full px-2 py-0.5 text-xs font-semibold"
        >{{ count.done }}/{{ count.total }}</span
      >
      <BaseButton
        variant="ghost-muted"
        icon="plus"
        size="xs"
        tooltip="Add subtask"
        aria-label="Add subtask"
        @click="subtaskDraft ??= {content: '', saving: false}"
      />

      <div aria-hidden="true" class="flex-1" />
      <BaseButton
        :variant="hideCompletedVariant"
        icon="eye-off"
        size="xs"
        :aria-pressed="isHidingCompleted"
        :tooltip="isHidingCompleted ? 'Show completed' : 'Hide completed'"
        @click="isHidingCompleted = !isHidingCompleted"
      />
    </div>

    <SubtaskItem
      v-for="subtask in visibleSubtasks"
      :key="subtask.id"
      :subtask="subtask"
      @set-done="setSubtaskDone(subtask.id, $event)"
      @save="updateSubtask(subtask.id, {content: $event})"
      @remove="removeSubtask(subtask.id)"
      @open="openSubtask(subtask.id)"
    />

    <SubtaskDraftItem v-if="subtaskDraft" />
  </section>
</template>
