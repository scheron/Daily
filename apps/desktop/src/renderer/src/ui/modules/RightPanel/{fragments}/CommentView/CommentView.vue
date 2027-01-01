<script setup lang="ts">
import {computed, nextTick, onMounted, useTemplateRef} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import MarkdownEditor from "@/ui/common/(editors)/MarkdownEditor"
import {useNestedEditorEscape} from "@/ui/modules/RightPanel/composables/useNestedEditorEscape"
import {useTaskEditor} from "@/ui/modules/RightPanel/composables/useTaskEditor"
import {getTaskTitle} from "@/ui/modules/RightPanel/utils/getTaskTitle"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import {useCommentWrite} from "./composables/useCommentWrite"

import type {Task, TaskComment} from "@daily/protocol"

const props = defineProps<{commentId: TaskComment["id"]}>()
const emit = defineEmits<{"open-task": [taskId: Task["id"]]}>()

const editorRef = useTemplateRef<InstanceType<typeof MarkdownEditor>>("editor")

const {localContent} = useTaskEditor()

const parentTitle = computed(() => getTaskTitle(localContent.value) || "Task")

const {content, onContentChange, flush, back, remove} = useCommentWrite(props.commentId)
const onEscape = useNestedEditorEscape()

onMounted(async () => {
  await nextTick()
  editorRef.value?.focus()
})

defineExpose({flush})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col" @keydown.esc.capture.exact="onEscape">
    <div class="h-toolbar flex shrink-0 items-center gap-2 px-4" style="-webkit-app-region: no-drag">
      <BaseButton class="min-w-0 shrink" variant="ghost" icon="chevron-left" size="sm" tooltip="Back (Esc)" aria-label="Back" @click="back">
        <span class="truncate">{{ parentTitle }}</span>
      </BaseButton>

      <div aria-hidden="true" class="flex-1" />

      <ConfirmPopup
        title="Delete comment?"
        message="This comment will be removed."
        confirm-text="Delete"
        cancel-text="Cancel"
        position="end"
        content-class="max-w-64"
        @confirm="remove"
      >
        <template #trigger="{show}">
          <BaseButton variant="error-ghost" icon="trash" size="sm" tooltip="Delete" aria-label="Delete comment" @click="show" />
        </template>
      </ConfirmPopup>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="flex min-h-full flex-col">
        <div class="min-h-40 flex-1 cursor-text px-4 py-4">
          <MarkdownEditor ref="editor" grow attachments task-chips :content="content" @update:content="onContentChange" @open-task="emit('open-task', $event)" />
        </div>
      </div>
    </div>
  </div>
</template>
