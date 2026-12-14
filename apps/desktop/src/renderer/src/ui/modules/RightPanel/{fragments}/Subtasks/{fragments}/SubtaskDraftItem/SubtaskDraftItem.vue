<script setup lang="ts">
import {nextTick, onMounted, useTemplateRef, watch} from "vue"
import {storeToRefs} from "pinia"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseCheckbox from "@/ui/base/BaseCheckbox.vue"
import BaseInput from "@/ui/base/BaseInput.vue"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {useSubtaskDraftTitle} from "./composables/useSubtaskDraftTitle"

const taskEditorStore = useTaskEditorStore()
const {subtaskDraft} = storeToRefs(taskEditorStore)

const inputRef = useTemplateRef<InstanceType<typeof BaseInput>>("input")

const firstLine = useSubtaskDraftTitle()

function onFocusOut(event: FocusEvent) {
  const row = event.currentTarget as HTMLElement
  if (nestedTarget.value?.kind === "subtask-draft" || row.contains(event.relatedTarget as Node | null)) return
  void taskEditorStore.saveSubtaskDraft()
}

function cancel() {
  if (!subtaskDraft.value?.saving) subtaskDraft.value = null
}

watch(nestedTarget, async (target, previous) => {
  if (target || previous?.kind !== "subtask-draft") return
  await nextTick()
  if (!nestedTarget.value && subtaskDraft.value) inputRef.value?.focus()
})

onMounted(() => inputRef.value?.focus())
</script>

<template>
  <div class="group flex min-h-8 items-center gap-2 px-4 py-1" @focusout="onFocusOut" @keydown.esc.stop.prevent="cancel">
    <BaseCheckbox aria-label="Done" disabled class="size-4 shrink-0 rounded-full" />
    <BaseInput
      ref="input"
      v-model="firstLine"
      bare
      hide-outline
      placeholder="New subtask"
      aria-label="New subtask"
      :readonly="subtaskDraft?.saving"
      class="min-w-0 flex-1 text-sm"
      @keydown.enter.prevent="taskEditorStore.saveSubtaskDraft(true)"
    />
    <BaseButton
      variant="ghost-muted"
      icon="chevron-right"
      size="xs"
      tooltip="Open subtask"
      aria-label="Open subtask"
      @mousedown.prevent
      @click="nestedTarget = {kind: 'subtask-draft'}"
    />
  </div>
</template>
