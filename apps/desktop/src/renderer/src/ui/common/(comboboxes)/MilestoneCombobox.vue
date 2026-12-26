<script setup lang="ts">
import {milestoneCompletion} from "@daily/protocol"

import {useMilestoneCombobox} from "@/composables/useMilestoneCombobox"
import BaseCombobox from "@/ui/base/BaseCombobox"
import BaseIcon from "@/ui/base/BaseIcon.vue"
import MilestoneIcon from "@/ui/common/(icons)/MilestoneIcon.vue"

import type {Milestone, Task} from "@daily/protocol"

const props = defineProps<{task: Task}>()
const emit = defineEmits<{update: [milestoneId: Milestone["id"] | null]; close: []}>()

const {query, rows, getRowKey, getRowLabel, isSelected, selectRow, createMilestone} = useMilestoneCombobox({
  task: () => props.task,
  onUpdate: (milestoneId) => emit("update", milestoneId),
  onClose: () => emit("close"),
})
</script>

<template>
  <div class="w-70">
    <BaseCombobox
      single
      :items="rows"
      :item-key="getRowKey"
      :filter-by="getRowLabel"
      :is-selected="isSelected"
      placeholder="Search or create milestone..."
      empty-text="No milestones found"
      @update:query="query = $event"
      @select="selectRow"
      @select-footer="createMilestone"
      @close="emit('close')"
      @escape="emit('close')"
    >
      <template #item="{item}">
        <BaseIcon v-if="item.kind === 'none'" name="milestone" class="size-3 shrink-0 opacity-50" />
        <MilestoneIcon v-else :completion="milestoneCompletion(item.milestone.progress)" :size="12" />
        <span class="flex-1 truncate">{{ getRowLabel(item) }}</span>
        <BaseIcon v-if="isSelected(item)" name="check" class="text-base-content/60 size-4 shrink-0" />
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
