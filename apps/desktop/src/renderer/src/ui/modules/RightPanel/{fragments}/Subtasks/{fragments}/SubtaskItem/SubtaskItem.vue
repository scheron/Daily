<script setup lang="ts">
import {nextTick, useTemplateRef, watch} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseCheckbox from "@/ui/base/BaseCheckbox.vue"
import BaseInput from "@/ui/base/BaseInput.vue"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import {useSubtaskItemEdit} from "./composables/useSubtaskItemEdit"

import type {Subtask} from "@daily/protocol"

const props = defineProps<{subtask: Subtask}>()

const emit = defineEmits<{
  setDone: [done: boolean]
  save: [content: string]
  remove: []
  open: []
}>()

const inputRef = useTemplateRef<InstanceType<typeof BaseInput>>("input")

const {isEditing, draft, isDeleting, title, startEditing, commit, cancel, commitOnParentSave} = useSubtaskItemEdit(() => props.subtask)

function onCommit() {
  const next = commit()
  if (next !== null) emit("save", next)
}

function onKeydown(event: KeyboardEvent) {
  const next = commitOnParentSave(event)
  if (next !== null) emit("save", next)
}

watch(isEditing, async (editing) => {
  if (!editing) return
  await nextTick()
  inputRef.value?.focus()
})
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
      @keydown="onKeydown"
      @keydown.enter.prevent="onCommit"
      @keydown.esc.stop.prevent="cancel"
      @blur="onCommit"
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
          <BaseButton variant="error-ghost" icon="trash" size="xs" tooltip="Delete" aria-label="Delete subtask" @click="show" />
        </template>
      </ConfirmPopup>

      <BaseButton variant="ghost-muted" icon="chevron-right" size="xs" tooltip="Open subtask" aria-label="Open subtask" @click="emit('open')" />
    </div>
  </div>
</template>
