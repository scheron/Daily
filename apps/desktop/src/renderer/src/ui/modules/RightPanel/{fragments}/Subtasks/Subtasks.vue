<script setup lang="ts">
import {computed} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import {openSubtask} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {useSubtasksList} from "./composables/useSubtasksList"
import SubtaskDraftItem from "./{fragments}/SubtaskDraftItem"
import SubtaskItem from "./{fragments}/SubtaskItem"

const {subtaskDraft, isHidingCompleted, visibleSubtasks, count, startDraft, setSubtaskDone, updateSubtask, removeSubtask} = useSubtasksList()

const hideCompletedVariant = computed(() => (isHidingCompleted.value ? "ghost-selected" : "ghost-muted"))
</script>

<template>
  <section class="flex flex-col pb-2">
    <div class="flex min-h-8 items-center gap-1.5 px-4 text-sm font-semibold">
      <BaseIcon name="list-checks" class="size-4" />
      <span>Subtasks</span>
      <span v-if="count" class="bg-base-content/10 text-base-content/60 rounded-full px-2 py-0.5 text-xs font-semibold"
        >{{ count.done }}/{{ count.total }}</span
      >
      <BaseButton variant="ghost-muted" icon="plus" size="xs" tooltip="Add subtask" aria-label="Add subtask" @click="startDraft" />

      <div aria-hidden="true" class="flex-1" />
      <BaseButton
        :variant="hideCompletedVariant"
        icon="eye-off"
        size="xs"
        aria-label="Hide completed"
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
