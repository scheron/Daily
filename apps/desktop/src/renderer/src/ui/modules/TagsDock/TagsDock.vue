<script setup lang="ts">
import {computed} from "vue"

import {useUiStore} from "@/stores/ui"
import BaseAnimation from "@/ui/base/BaseAnimation.vue"
import DynamicTagsPanel from "@/ui/common/(panels)/DynamicTagsPanel.vue"
import {cn} from "@/utils/ui/tailwindcss"
import {useTagsDock} from "./composables/useTagsDock"

const props = defineProps<{compact: boolean}>()

const uiStore = useUiStore()

const dockClass = computed(() => cn("pointer-events-none absolute right-1/2 top-2 z-30 mr-28 flex", [props.compact ? "left-20 min-w-14" : "left-24"]))

const {filteredTags, selectedChipIds, onSelectTag} = useTagsDock()
</script>

<template>
  <BaseAnimation name="fade" :duration="200">
    <div v-if="filteredTags.length && !uiStore.isCalendarDockExpanded" :class="dockClass">
      <DynamicTagsPanel
        :tags="filteredTags"
        :selected-tags="selectedChipIds"
        popup-hover-mode
        selectable
        size="md"
        row-class="dock-surface pointer-events-auto h-8.5 gap-1.5 rounded-full p-0.5 [-webkit-app-region:no-drag]"
        @select="onSelectTag"
      />
    </div>
  </BaseAnimation>
</template>
