<script setup lang="ts">
import {computed, nextTick, onMounted, useTemplateRef} from "vue"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseCheckbox from "@/ui/base/BaseCheckbox.vue"
import MarkdownEditor from "@/ui/common/(editors)/MarkdownEditor"
import {useNestedEditorEscape} from "@/ui/modules/RightPanel/composables/useNestedEditorEscape"
import {openedSubtaskId} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {useTaskEditor} from "@/ui/modules/RightPanel/composables/useTaskEditor"
import {nestedTarget} from "@/ui/modules/RightPanel/nestedTarget"
import {getTaskTitle} from "@/ui/modules/RightPanel/utils/getTaskTitle"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import {useConfirmUnsavedModal} from "@/ui/overlays/ConfirmUnsavedModal"
import {useSubtaskWrite} from "./composables/useSubtaskWrite"

import type {Subtask} from "@daily/protocol"

const props = defineProps<{subtaskId?: Subtask["id"]}>()

const taskEditorStore = useTaskEditorStore()
const editorRef = useTemplateRef<InstanceType<typeof MarkdownEditor>>("editor")

const {localContent} = useTaskEditor()
const saved = props.subtaskId ? useSubtaskWrite(props.subtaskId) : null
const {open: confirmLeaveIfDirty} = useConfirmUnsavedModal()

const parentTitle = computed(() => getTaskTitle(localContent.value) || "Task")
const content = computed(() => saved?.content.value ?? taskEditorStore.subtaskDraft?.content ?? "")

const onEscape = useNestedEditorEscape()

function onContentChange(next: string) {
  if (saved) saved.onContentChange(next)
  else if (taskEditorStore.subtaskDraft && !taskEditorStore.subtaskDraft.saving) taskEditorStore.subtaskDraft.content = next
}

function back() {
  if (saved) {
    void saved.flush()
    openedSubtaskId.value = null
  } else {
    nestedTarget.value = null
  }
}

async function onDelete() {
  if (await saved?.remove()) openedSubtaskId.value = null
}

async function onMakeTask() {
  if (!saved || !(await saved.flush())) return
  if (!(await confirmLeaveIfDirty())) return
  const task = await saved.startMakeTask()
  if (!task) return
  openedSubtaskId.value = null
  await taskEditorStore.open(task.id)
}

onMounted(async () => {
  await nextTick()
  editorRef.value?.focus()
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col" @keydown.esc.capture.exact="!saved && onEscape($event)">
    <div class="h-toolbar flex shrink-0 items-center gap-2 px-4" style="-webkit-app-region: no-drag">
      <BaseButton class="min-w-0 shrink" variant="ghost" icon="chevron-left" size="sm" tooltip="Back (Esc)" aria-label="Back" @click="back">
        <span class="truncate">{{ parentTitle }}</span>
      </BaseButton>

      <div aria-hidden="true" class="flex-1" />

      <div v-if="saved" class="flex shrink-0 items-center gap-0.5">
        <BaseButton v-if="subtaskId && !taskEditorStore.isPendingId(subtaskId)" variant="ghost" size="sm" @click="onMakeTask">Make a task</BaseButton>

        <ConfirmPopup
          title="Delete subtask?"
          message="This subtask will be removed."
          confirm-text="Delete"
          cancel-text="Cancel"
          position="end"
          content-class="max-w-64"
          @confirm="onDelete"
        >
          <template #trigger="{show}">
            <BaseButton variant="error-ghost" icon="trash" size="sm" tooltip="Delete" @click="show" />
          </template>
        </ConfirmPopup>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="flex min-h-full flex-col">
        <label v-if="saved" class="flex items-center gap-2 px-4 py-2 text-sm">
          <BaseCheckbox
            :model-value="saved.subtask.value?.done ?? false"
            :disabled="saved.isDeleting.value"
            class="size-4 rounded-full"
            @click.prevent="saved.toggleDone"
          />
          Done
        </label>

        <div class="min-h-40 flex-1 cursor-text px-4 py-4">
          <MarkdownEditor
            ref="editor"
            grow
            attachments
            :content="content"
            :readonly="saved ? saved.isDeleting.value : taskEditorStore.subtaskDraft?.saving"
            @update:content="onContentChange"
          />
        </div>
      </div>
    </div>
  </div>
</template>
