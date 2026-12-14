<script setup lang="ts">
import {nextTick, ref, useTemplateRef, watch} from "vue"

import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import MarkdownContent from "@/ui/common/(misc)/MarkdownContent.vue"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import CommentPreview from "./{fragments}/CommentPreview.vue"
import CommentSourceBadge from "./{fragments}/CommentSourceBadge.vue"
import ActivityStamp from "../../../ActivityStamp.vue"

import type {TaskComment} from "@daily/protocol"

const props = defineProps<{comment: TaskComment; full?: boolean}>()

const emit = defineEmits<{open: [row: HTMLElement]; remove: []}>()

const rowRef = useTemplateRef<HTMLDivElement>("row")
const isClipped = ref(false)

function open() {
  if (rowRef.value) emit("open", rowRef.value)
}

function focusClippedContent() {
  rowRef.value?.focus({preventScroll: true})
}

function focusRow(event: MouseEvent) {
  if (props.full) return
  const target = event.target as HTMLElement
  if (!target.closest("button, a, [role=img]")) (event.currentTarget as HTMLElement).focus({preventScroll: true})
}

watch(isClipped, async () => {
  const row = rowRef.value
  if (row?.querySelector("[data-comment-opener]") !== document.activeElement) return
  await nextTick()
  row?.querySelector<HTMLElement>("[data-comment-opener]")?.focus({preventScroll: true})
})
</script>

<template>
  <div
    ref="row"
    class="comment-row group relative grid grid-cols-[2rem_20px_minmax(0,1fr)] items-start gap-1.5 py-1"
    :tabindex="full ? undefined : 0"
    @click="focusRow"
  >
    <ActivityStamp :at="comment.createdAt">
      <CommentSourceBadge :kind="comment.kind" :provider="comment.provider" />
    </ActivityStamp>
    <MarkdownContent v-if="full" :content="comment.content" :minimizable="false" class="comment-markdown min-w-0 select-text" />
    <CommentPreview
      v-else
      :content="comment.content"
      class="comment-markdown min-w-0 select-text"
      @clip-focus="focusClippedContent"
      @clipping-change="isClipped = $event"
    />
    <button
      v-if="!full && isClipped"
      type="button"
      data-comment-opener
      class="text-accent focus-visible-accent col-start-3 flex cursor-pointer items-center gap-0.5 justify-self-start rounded text-xs leading-5 hover:underline"
      @click="open"
    >
      View more <BaseIcon name="chevron-right" class="size-3" aria-hidden="true" />
    </button>

    <div v-if="!full" class="comment-actions">
      <ConfirmPopup
        title="Delete comment?"
        message="This comment will be removed."
        confirm-text="Delete"
        cancel-text="Cancel"
        position="end"
        content-class="max-w-64"
        @confirm="emit('remove')"
      >
        <template #trigger="{show}">
          <BaseButton variant="error-ghost" icon="trash" size="xs" tooltip="Delete" aria-label="Delete comment" @click="show" />
        </template>
      </ConfirmPopup>
      <BaseButton
        v-if="!isClipped"
        data-comment-opener
        variant="primary-ghost"
        icon="chevron-right"
        size="xs"
        tooltip="Open comment"
        aria-label="Open comment"
        @click="open"
      />
    </div>
  </div>
</template>

<style scoped>
.comment-row {
  --action-bar-top: -0.1875rem;
  --action-bar-height: calc(2rem + 2px);
}

.comment-row:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
  border-radius: 0.25rem;
}

.comment-actions {
  position: absolute;
  top: var(--action-bar-top);
  right: 0;
  z-index: 3;
  display: flex;
  height: var(--action-bar-height);
  gap: 0.125rem;
  padding: 0.25rem;
  border: 1px solid color-mix(in oklab, var(--color-base-content) 10%, transparent);
  border-radius: 999px;
  background: var(--color-base-100);
  box-shadow: 0 2px 4px rgb(0 0 0 / 8%);
  opacity: 0;
  transition: opacity 150ms ease-out;
  pointer-events: none;
}

.comment-row:hover .comment-actions,
.comment-row:focus-within .comment-actions {
  opacity: 1;
  pointer-events: auto;
}

.comment-markdown :deep(.markdown-preview-content > :first-child) {
  margin-top: 0;
}

.comment-markdown :deep(.markdown-preview-content > :last-child) {
  margin-bottom: 0;
}

.comment-markdown :deep(:is(h1, h2, h3, h4, h5, h6)) {
  margin-top: 0.25rem;
  margin-bottom: 0.1rem;
}

.comment-markdown :deep(:is(h1, h2)) {
  font-size: 1.15em !important;
  margin: 0.25rem 0 0.1rem !important;
  padding-bottom: 0 !important;
}
</style>
