<script setup lang="ts">
import BaseButton from "@/ui/base/BaseButton"
import MarkdownContent from "@/ui/common/(misc)/MarkdownContent.vue"
import ConfirmPopup from "@/ui/overlays/ConfirmPopup.vue"
import CommentSourceBadge from "./{fragments}/CommentSourceBadge.vue"
import ActivityStamp from "../ActivityStamp.vue"

import type {Task, TaskComment} from "@daily/protocol"

defineProps<{comment: TaskComment}>()
const emit = defineEmits<{edit: [event: MouseEvent]; remove: []; "open-task": [taskId: Task["id"]]}>()
</script>

<template>
  <div class="comment-row relative">
    <ActivityStamp :at="comment.createdAt">
      <CommentSourceBadge :kind="comment.kind" :provider="comment.provider" />
    </ActivityStamp>
    <MarkdownContent
      :content="comment.content"
      :minimizable="false"
      task-chips
      class="comment-markdown col-start-2 row-start-1 min-w-0 select-text"
      @open-task="emit('open-task', $event)"
    />

    <div class="comment-actions">
      <BaseButton variant="primary-ghost" icon="pencil" size="xs" tooltip="Edit" aria-label="Edit comment" @click="emit('edit', $event)" />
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
    </div>
  </div>
</template>

<style scoped>
.comment-actions {
  position: sticky;
  top: calc(var(--day-height) + 0.25rem);
  grid-area: 1 / 2;
  justify-self: end;
  z-index: 1;
  display: flex;
  gap: 0.125rem;
  padding: 0.125rem;
  border: 1px solid color-mix(in oklab, var(--color-base-content) 10%, transparent);
  border-radius: 999px;
  background: var(--color-base-100);
  box-shadow: 0 2px 4px rgb(0 0 0 / 8%);
  opacity: 0;
  transition: opacity 150ms ease-out;
  pointer-events: none;
}

.comment-row:hover .comment-actions,
.comment-actions:has(:focus-visible) {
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
