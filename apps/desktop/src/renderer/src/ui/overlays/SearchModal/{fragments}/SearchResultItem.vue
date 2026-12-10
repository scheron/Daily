<script setup lang="ts">
import {computed, useTemplateRef, watch} from "vue"

import {sortTags} from "@daily/protocol"
import {normalize, toDateLabel} from "@daily/std"

import {useMarkdownPreview} from "@/composables/useMarkdownPreview"
import {TASK_COLUMNS} from "@/constants/ui"
import BaseButton from "@/ui/base/BaseButton"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import ProjectIcon from "@/ui/common/(icons)/ProjectIcon.vue"
import {getProjectName} from "@/utils/projects/getProjectName"
import {cn} from "@/utils/ui/tailwindcss"
import {highlightRenderedPhrase} from "../utils/highlightRenderedPhrase"

import type {TaskSearchResult} from "@daily/protocol"

const props = defineProps<{result: TaskSearchResult; query?: string; milestoneName?: string | null}>()
const emit = defineEmits<{open: []}>()

const containerRef = useTemplateRef("container")

const status = computed(() => TASK_COLUMNS.find((column) => column.status === props.result.task.status)!)
const statusIconClass = computed(() => cn("size-3.5", status.value.textClass))
const sortedTags = computed(() => sortTags(props.result.task.tags))
const projectName = computed(() => getProjectName(props.result.branch))
const plannedDate = computed(() => {
  const date = props.result.task.scheduled?.date
  return date ? toDateLabel(date, {short: true}) : "No date"
})
const content = computed(() => props.result.task.content)
const previewOptions = computed(() => {
  const matches = props.result.matches
  const phrase = !matches?.length && props.query ? normalize(props.query) : ""
  return {isCompact: false, matches, exactPhrase: phrase && normalize(content.value).includes(phrase) ? phrase : null}
})

const preview = useMarkdownPreview(containerRef, content, previewOptions)

function onClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("a, button, input")) return
  if (!window.getSelection()?.isCollapsed) return
  emit("open")
}

watch(preview, (element) => {
  const {exactPhrase} = previewOptions.value
  if (element && exactPhrase) highlightRenderedPhrase(element, exactPhrase)
})
</script>

<template>
  <article
    class="hover:border-accent/50 focus-within:border-accent/50 border-base-300 min-w-0 cursor-pointer rounded-lg border px-3 py-2"
    @click="onClick"
  >
    <div class="text-base-content/70 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span class="flex items-center gap-1">
        <BaseIcon name="calendar" class="size-3.5" />
        {{ plannedDate }}
      </span>
      <span class="flex min-w-0 items-center gap-1">
        <ProjectIcon :project="result.branch" class="size-3.5 shrink-0" />
        <span class="truncate">{{ projectName }}</span>
      </span>
      <span v-if="milestoneName" class="flex min-w-0 items-center gap-1">
        <BaseIcon name="milestone" class="text-accent size-3.5 shrink-0" />
        <span class="truncate">{{ milestoneName }}</span>
      </span>
      <span class="ml-auto flex items-center gap-1">
        <BaseIcon :name="status.icon" :class="statusIconClass" />
        {{ status.label }}
      </span>
      <BaseButton type="button" variant="ghost" icon="chevron-right" size="xs" aria-label="Open task" @click="emit('open')" />
    </div>

    <div ref="container" class="search-preview text-base-content mt-1 min-w-0 overflow-x-auto text-sm [overflow-wrap:anywhere]" />

    <div v-if="sortedTags.length" class="mt-2 flex flex-wrap gap-1">
      <span
        v-for="tag in sortedTags"
        :key="tag.id"
        class="pointer-events-none inline-flex h-6 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-transparent px-2 font-medium"
        :style="{color: tag.color}"
      >
        <span class="text-sm leading-none">#</span>
        <span class="truncate text-xs">{{ tag.name }}</span>
      </span>
    </div>
  </article>
</template>

<style scoped>
.search-preview :deep(.markdown-preview) {
  font-family: inherit;
}
</style>
