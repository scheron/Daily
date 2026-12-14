<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch} from "vue"

import {useTaskEditorStore} from "@/stores/task-editor"
import BaseButton from "@/ui/base/BaseButton"
import BaseCheckbox from "@/ui/base/BaseCheckbox.vue"
import BaseInput from "@/ui/base/BaseInput.vue"
import {useSubtaskEditorOpen} from "@/ui/modules/RightPanel/composables/useSubtaskEditorOpen"
import {getTaskTitle} from "@/ui/modules/RightPanel/utils/getTaskTitle"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import {SHORTCUTS_MAP} from "@shared/constants/shortcuts"
import {acceleratorsMatch} from "@shared/utils/shortcuts/acceleratorsMatch"
import {formatEventToAccelerator} from "@shared/utils/shortcuts/formatEventToAccelerator"

import type {Subtask} from "@daily/protocol"

const props = defineProps<{subtask: Subtask}>()

const emit = defineEmits<{
  setDone: [done: boolean]
  save: [content: string]
  remove: []
  open: []
}>()

const taskEditorStore = useTaskEditorStore()

const inputRef = useTemplateRef<InstanceType<typeof BaseInput>>("input")
const isEditing = ref(false)
const draft = ref("")

const isDeleting = computed(() => taskEditorStore.isPendingSubtaskDeleting(props.subtask.id))
const firstLineIndex = computed(() =>
  Math.max(
    0,
    props.subtask.content.split("\n").findIndex((line) => line.trim()),
  ),
)
const title = computed(() => getTaskTitle(props.subtask.content))

const isSubtaskEditorOpen = useSubtaskEditorOpen()

function startEditing() {
  isEditing.value = true
}

function commit() {
  if (!isEditing.value || isDeleting.value) return
  const text = draft.value.trim()
  isEditing.value = false
  if (!text) return
  const lines = props.subtask.content.split("\n")
  if (lines[firstLineIndex.value].trim() === text) return
  lines[firstLineIndex.value] = text
  emit("save", lines.join("\n"))
}

function cancel() {
  if (!isEditing.value) return
  isEditing.value = false
}

function commitOnParentSave(event: KeyboardEvent) {
  if (!taskEditorStore.isPendingId(props.subtask.id)) return
  if (acceleratorsMatch(formatEventToAccelerator(event), SHORTCUTS_MAP["editor:save"].accelerator)) commit()
}

watch(
  isEditing,
  async (editing) => {
    isSubtaskEditorOpen.value = editing
    if (!editing) return
    draft.value = props.subtask.content.split("\n")[firstLineIndex.value].trim()
    await nextTick()
    inputRef.value?.focus()
  },
  {immediate: true},
)

onBeforeUnmount(() => (isSubtaskEditorOpen.value = false))
</script>

<template>
  <div class="border-base-content/10 group flex min-h-8 items-center gap-2 border-b px-4 py-1">
    <BaseCheckbox
      :model-value="subtask.done"
      :aria-label="`Done: ${title}`"
      :disabled="isDeleting"
      class="size-4 shrink-0 rounded-full"
      @click="emit('setDone', !subtask.done)"
    />

    <BaseInput
      v-if="isEditing"
      ref="input"
      v-model="draft"
      :readonly="isDeleting"
      bare
      hide-outline
      placeholder="New subtask"
      class="min-w-0 flex-1 text-sm"
      @keydown="commitOnParentSave"
      @keydown.enter.prevent="commit"
      @keydown.esc.stop.prevent="cancel"
      @blur="commit()"
    />

    <button
      v-else
      v-tooltip="title"
      type="button"
      :disabled="isDeleting"
      class="min-w-0 flex-1 cursor-text select-text truncate text-left text-sm"
      @click="startEditing"
    >
      {{ title }}
    </button>

    <div v-if="!isEditing" class="flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
      <ConfirmPopup
        title="Delete subtask?"
        message="This subtask will be removed."
        confirm-text="Delete"
        cancel-text="Cancel"
        position="end"
        content-class="max-w-64"
        @confirm="emit('remove')"
      >
        <template #trigger="{show}">
          <BaseButton variant="error-ghost" icon="trash" size="xs" tooltip="Delete" @click="show" />
        </template>
      </ConfirmPopup>

      <BaseButton variant="ghost-muted" icon="chevron-right" size="xs" tooltip="Open subtask" @click="emit('open')" />
    </div>
  </div>
</template>
