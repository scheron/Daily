<script setup lang="ts">
import {useBranchCombobox} from "@/composables/useBranchCombobox"
import BaseCombobox from "@/ui/base/BaseCombobox"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import ProjectIcon from "@/ui/common/(icons)/ProjectIcon.vue"

import type {Branch} from "@daily/protocol"

const props = defineProps<{
  selectedId: Branch["id"] | null
  /** Several selected projects; wins over `selectedId`. */
  selectedIds?: readonly Branch["id"][]
  /** Offers "All projects" as the first row. */
  hasAllProjects?: boolean
  /** Marks every row, All projects included. */
  isAllProjectsSelected?: boolean
  /** `Cmd`+click on a project keeps the menu open and emits `select` with `isMulti`. */
  isMultiSelect?: boolean
}>()
const emit = defineEmits<{select: [branch: Branch, options: {isMulti: boolean}]; "select-all": []; close: []}>()

const {query, rows, getRowKey, getRowLabel, isRowSelected, isMultiClick, onSelect, onCreate} = useBranchCombobox({
  selectedId: () => props.selectedId,
  selectedIds: () => props.selectedIds,
  hasAllProjects: () => props.hasAllProjects,
  isAllProjectsSelected: () => props.isAllProjectsSelected,
  isMultiSelect: () => props.isMultiSelect,
  onSelect: (branch, options) => emit("select", branch, options),
  onSelectAll: () => emit("select-all"),
  onClose: () => emit("close"),
})
</script>

<template>
  <div class="w-64">
    <BaseCombobox
      :items="rows"
      :item-key="getRowKey"
      :filter-by="getRowLabel"
      :is-selected="isRowSelected"
      single
      :hold-open="isMultiClick"
      placeholder="Search or create project..."
      empty-text="No projects found"
      @update:query="query = $event"
      @select="onSelect"
      @select-footer="onCreate"
      @close="emit('close')"
      @escape="emit('close')"
    >
      <template #item="{item}">
        <BaseIcon v-if="item.kind === 'all'" name="layers" class="size-4.5 shrink-0" />
        <ProjectIcon v-else :project="item.branch" class="size-4.5 shrink-0" />
        <span class="flex-1 truncate">{{ getRowLabel(item) }}</span>
        <BaseIcon v-if="isRowSelected(item)" name="check" class="text-base-content/60 size-4 shrink-0" />
      </template>

      <template #footer="{query: createName}">
        <BaseIcon name="plus" class="text-base-content/60 size-4 shrink-0" />
        <span class="truncate"
          >Create <span class="font-medium">"{{ createName }}"</span></span
        >
      </template>
    </BaseCombobox>
  </div>
</template>
