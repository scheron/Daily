<script setup lang="ts">
import {computed, toRef, useTemplateRef} from "vue"

import {useContentClamp} from "@/composables/useContentClamp"
import {useMarkdownPreview} from "@/composables/useMarkdownPreview"
import {useImagePreviewModal} from "@/ui/overlays/ImagePreviewModal"
import {cn} from "@/utils/ui/tailwindcss"

import type {Task} from "@daily/protocol"

const props = withDefaults(
  defineProps<{
    content: string
    /** Content taller than 200px is cut to `--task-content-minimized-height` behind a fade. Off when the content has to stay readable in full. */
    minimizable?: boolean
    /** Long lines of a code block are cut off instead of getting a scrollbar, so a horizontal gesture over the content reaches the container behind it. */
    clipCode?: boolean
    /** Renders live standalone `DT-…` task IDs as interactive inline chips. */
    taskChips?: boolean
  }>(),
  {minimizable: true, clipCode: false, taskChips: false},
)

const emit = defineEmits<{"open-task": [taskId: Task["id"]]}>()

const containerRef = useTemplateRef<HTMLDivElement>("container")
const content = toRef(props, "content")
const minimizable = toRef(props, "minimizable")

const previewOptions = computed(() => ({isCompact: false, isCodeClipped: props.clipCode, taskChips: props.taskChips}))

const {open: openImagePreview} = useImagePreviewModal()
const contentElementRef = useMarkdownPreview(containerRef, content, previewOptions)
const {shouldClamp} = useContentClamp(contentElementRef, minimizable)

const markdownViewClass = computed(() => cn("markdown-view", {"is-minimized": shouldClamp.value}))

function onContentClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return

  const chip = target.closest<HTMLElement>("[data-task-chip]")
  const taskId = chip?.dataset.taskChip
  if (chip && taskId && containerRef.value?.contains(chip)) {
    event.preventDefault()
    event.stopPropagation()
    emit("open-task", taskId)
    return
  }

  const image = target.closest("img")
  if (!(image instanceof HTMLImageElement)) return
  if (!containerRef.value?.contains(image)) return

  event.preventDefault()
  event.stopPropagation()
  openImagePreview(image.currentSrc || image.src, image.alt || "Image preview")
}
</script>

<template>
  <div ref="container" :class="markdownViewClass" @click="onContentClick"></div>
</template>

<style scoped>
.markdown-view {
  width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
}

.markdown-view :deep(.markdown-image img) {
  cursor: zoom-in;
}

.markdown-view.is-minimized {
  position: relative;
  max-height: var(--task-content-minimized-height);
  overflow: hidden;
}

.markdown-view.is-minimized::after {
  content: "";
  pointer-events: none;
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  height: 24px;
  background: linear-gradient(to bottom, transparent, var(--color-base-100));
}
</style>
